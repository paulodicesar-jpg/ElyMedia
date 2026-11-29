import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import {
  SupabaseService,
  SupabaseUserMediaRow,
  UserMediaStatus,
  UserMediaType
} from './supabase.service';

export type MediaCategory = 'books' | 'games' | 'movies' | 'series';

export interface MediaItem {
  id: string;
  externalId?: string;
  title: string;
  creator: string;
  category: MediaCategory;
  coverUrl?: string;
  year?: string;
  description?: string;
  status?: UserMediaStatus;
  userRating?: number | null;
  userReview?: string | null;
  isFavorite?: boolean;
}

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
}

interface OpenLibraryResponse {
  docs?: OpenLibraryDoc[];
}

interface ItunesResultItem {
  trackId?: number;
  collectionId?: number;
  trackName?: string;
  artistName?: string;
  releaseDate?: string;
  artworkUrl100?: string;
  longDescription?: string;
  shortDescription?: string;
  kind?: string;
  wrapperType?: string;
}

interface ItunesSearchResponse {
  results?: ItunesResultItem[];
}

interface TvMazeShow {
  id?: number;
  name?: string;
  premiered?: string;
  summary?: string;
  network?: { name?: string } | null;
  webChannel?: { name?: string } | null;
  image?: { medium?: string; original?: string } | null;
}

interface TvMazeSearchItem {
  show?: TvMazeShow;
}

interface CheapSharkGameItem {
  gameID?: string;
  external?: string;
  title?: string;
  thumb?: string;
}

const SHELF_STORAGE_PREFIX = 'elymedia.shelfIds.v1';
const CATALOG_CACHE_PREFIX = 'elymedia.catalogItems.v1';

function userStorageKey(prefix: string, userId?: string | null): string {
  const clean = userId?.trim();
  return clean ? `${prefix}:${clean}` : `${prefix}:guest`;
}

function categoryToDbType(category: MediaCategory): UserMediaType {
  switch (category) {
    case 'books':
      return 'book';
    case 'games':
      return 'game';
    case 'movies':
    case 'series':
      return 'movie';
  }
}

function dbTypeToCategory(type: UserMediaType): MediaCategory {
  switch (type) {
    case 'book':
      return 'books';
    case 'game':
      return 'games';
    case 'movie':
      return 'movies';
  }
}

function stripHtml(raw?: string): string | undefined {
  if (!raw) return undefined;
  const text = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return text || undefined;
}

function upgradeArtwork(url?: string, size = '600x600bb'): string {
  if (!url) return '';
  return url.replace(/\/\d+x\d+bb\.(jpg|png|webp)$/i, `/${size}.$1`);
}

function loadSavedShelfIds(userId?: string | null): string[] {
  try {
    const key = userStorageKey(SHELF_STORAGE_PREFIX, userId);
    let raw = localStorage.getItem(key);
    if (!raw && userId?.trim()) {
      raw = localStorage.getItem(SHELF_STORAGE_PREFIX);
      if (raw) {
        localStorage.setItem(key, raw);
        localStorage.removeItem(SHELF_STORAGE_PREFIX);
      }
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function loadCachedItems(userId?: string | null): MediaItem[] {
  try {
    const key = userStorageKey(CATALOG_CACHE_PREFIX, userId);
    let raw = localStorage.getItem(key);
    if (!raw && userId?.trim()) {
      raw = localStorage.getItem(CATALOG_CACHE_PREFIX);
      if (raw) {
        localStorage.setItem(key, raw);
        localStorage.removeItem(CATALOG_CACHE_PREFIX);
      }
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly supabase = inject(SupabaseService);
  private readonly auth = inject(AuthService);

  readonly activeCategory = signal<MediaCategory>('books');
  readonly searchQuery = signal<string>('');
  readonly loading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly items = signal<MediaItem[]>([]);
  readonly shelfIds = signal<string[]>([]);

  private searchSeq = 0;
  private activeUserKey: string | null = null;

  readonly shelfCount = computed(() => this.shelfIds().length);

  private readonly remoteResults = signal<MediaItem[]>([]);
  private readonly remoteCategory = signal<MediaCategory | null>(null);

  readonly filteredItems = computed(() => {
    const category = this.activeCategory();
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return [];

    if (this.remoteCategory() === category && this.remoteResults().length > 0) {
      return this.remoteResults();
    }

    const norm = (v: string) =>
      v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const q = norm(query);

    return this.items().filter((item) => {
      if (item.category !== category) return false;
      return (
        norm(item.title).includes(q) ||
        norm(item.creator).includes(q) ||
        norm(item.description ?? '').includes(q)
      );
    });
  });

  constructor() {
    effect(() => {
      const isAuth = this.auth.isAuthenticated();
      const userId = isAuth ? this.auth.currentUser()?.id?.trim() || null : null;
      if (this.activeUserKey !== userId) {
        this.activeUserKey = userId;
        if (!userId) {
          this.shelfIds.set([]);
          this.items.set([]);
          return;
        }
        this.shelfIds.set(loadSavedShelfIds(userId));
        this.items.set(loadCachedItems(userId));
        void this.pullShelfFromSupabase();
      }
    });

    effect(() => {
      const userId = this.activeUserKey;
      if (!userId) return;
      const ids = this.shelfIds();
      try {
        localStorage.setItem(userStorageKey(SHELF_STORAGE_PREFIX, userId), JSON.stringify(ids));
      } catch {
        // Ignora erro de armazenamento indisponivel
      }
    });

    effect(() => {
      const userId = this.activeUserKey;
      if (!userId) return;
      const savedSet = new Set(this.shelfIds());
      const toKeep = this.items()
        .filter((item) => savedSet.has(item.id) || Boolean(item.userRating) || Boolean(item.userReview))
        .slice(0, 80);
      try {
        localStorage.setItem(userStorageKey(CATALOG_CACHE_PREFIX, userId), JSON.stringify(toKeep));
      } catch {
        // Ignora erro de armazenamento indisponivel
      }
    });
  }

  setCategory(category: MediaCategory): void {
    this.activeCategory.set(category);
    this.errorMessage.set(null);
  }

  setSearchQuery(query: string): void {
    this.searchQuery.set(query);
  }

  isSaved(itemId: string): boolean {
    return this.shelfIds().includes(itemId);
  }

  toggleShelfItem(itemId: string): void {
    this.shelfIds.update((ids) =>
      ids.includes(itemId) ? ids.filter((id) => id !== itemId) : [...ids, itemId]
    );
  }


  addManualItem(input: {
    title: string;
    category: MediaCategory;
    year?: string;
    creator?: string;
    coverUrl?: string;
    status?: UserMediaStatus;
  }): MediaItem {
    const newItem: MediaItem = {
      id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: input.title.trim(),
      category: input.category,
      year: input.year?.trim() || undefined,
      creator: input.creator?.trim() || 'Cadastro manual',
      coverUrl: input.coverUrl?.trim() || '',
      status: input.status || 'backlog',
      userRating: null,
      userReview: '',
      isFavorite: false
    };
    this.items.update((list) => [newItem, ...list]);
    this.shelfIds.update((ids) => (ids.includes(newItem.id) ? ids : [newItem.id, ...ids]));
    return newItem;
  }

  toggleFavorite(itemId: string): void {
    this.items.update((list) =>
      list.map((it) => (it.id === itemId ? { ...it, isFavorite: !it.isFavorite } : it))
    );
  }

  updateShelfEntry(
    itemId: string,
    patch: { status?: UserMediaStatus; userRating?: number | null; userReview?: string | null }
  ): MediaItem | undefined {
    let updated: MediaItem | undefined;
    this.items.update((list) =>
      list.map((it) => {
        if (it.id !== itemId) return it;
        updated = {
          ...it,
          status: patch.status !== undefined ? patch.status : it.status ?? 'backlog',
          userRating: patch.userRating !== undefined ? patch.userRating : it.userRating ?? null,
          userReview: patch.userReview !== undefined ? patch.userReview : it.userReview ?? null
        };
        return updated;
      })
    );
    return updated;
  }

  setShelfState(itemId: string, saved: boolean): void {
    this.shelfIds.update((ids) => {
      const exists = ids.includes(itemId);
      if (saved && !exists) return [...ids, itemId];
      if (!saved && exists) return ids.filter((id) => id !== itemId);
      return ids;
    });
  }

  createOrUpdateMedia(params: {
    id?: string;
    title: string;
    creator?: string;
    category: MediaCategory;
    coverUrl?: string;
    year?: string;
    description?: string;
    rating?: number | null;
    review?: string | null;
    addToShelf?: boolean;
  }): MediaItem {
    const cleanTitle = params.title.trim();
    const id =
      params.id?.trim() ||
      `custom-${params.category}-${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || Date.now()}`;

    let resolved: MediaItem = {
      id,
      externalId: id,
      title: cleanTitle,
      creator: params.creator?.trim() || (params.category === 'series' ? 'Serie' : 'Titulo'),
      category: params.category,
      coverUrl: params.coverUrl?.trim() || '',
      year: params.year,
      description: params.description,
      status: 'backlog',
      userRating: params.rating ?? null,
      userReview: params.review?.trim() || null
    };

    this.items.update((current) => {
      const existing = current.find((it) => it.id === id);
      if (existing) {
        resolved = {
          ...existing,
          title: cleanTitle || existing.title,
          creator: params.creator?.trim() || existing.creator,
          category: params.category || existing.category,
          coverUrl: params.coverUrl !== undefined ? params.coverUrl.trim() : existing.coverUrl,
          userRating: params.rating !== undefined ? params.rating : existing.userRating,
          userReview: params.review !== undefined ? params.review?.trim() || null : existing.userReview
        };
        return current.map((it) => (it.id === id ? resolved : it));
      }
      return [resolved, ...current];
    });

    if (params.addToShelf) {
      this.setShelfState(id, true);
    }

    return resolved;
  }

  private resolveSupabaseUserId(): string | null {
    const userId = this.auth.currentUser()?.id?.trim();
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return userId && uuidPattern.test(userId) ? userId : null;
  }

  private toUserMediaRow(item: MediaItem, userId: string): SupabaseUserMediaRow {
    return {
      user_id: userId,
      media_id: item.id,
      external_id: item.externalId || item.id,
      type: categoryToDbType(item.category),
      title: item.title,
      subtitle_or_author: item.creator,
      cover_url: item.coverUrl || '',
      release_year: item.year ?? null,
      description: item.description ?? null,
      status: item.status ?? 'backlog',
      user_rating: item.userRating ?? null,
      user_review: item.userReview ?? null,
      updated_at: new Date().toISOString()
    };
  }

  private fromUserMediaRow(row: SupabaseUserMediaRow): MediaItem {
    return {
      id: row.media_id,
      externalId: row.external_id,
      title: row.title,
      creator: row.subtitle_or_author,
      category: dbTypeToCategory(row.type),
      coverUrl: row.cover_url,
      year: row.release_year ?? undefined,
      description: row.description ?? undefined,
      status: row.status,
      userRating: row.user_rating ?? null,
      userReview: row.user_review ?? null
    };
  }

  async pullShelfFromSupabase(): Promise<boolean> {
    if (!this.supabase.isConfigured()) return false;
    const userId = this.resolveSupabaseUserId();
    if (!userId) return false;

    try {
      const encodedUserId = encodeURIComponent(userId);
      const rows = await this.supabase.selectRows<SupabaseUserMediaRow>(
        'user_media',
        `user_id=eq.${encodedUserId}&select=id,user_id,media_id,external_id,type,title,subtitle_or_author,cover_url,release_year,description,status,user_rating,user_review,updated_at`
      );

      const remoteItems = rows.map((row) => this.fromUserMediaRow(row));
      const remoteIds = remoteItems.map((item) => item.id);

      this.items.update((current) => {
        const mergedMap = new Map<string, MediaItem>();
        for (const item of current) mergedMap.set(item.id, item);
        for (const item of remoteItems) mergedMap.set(item.id, item);
        return Array.from(mergedMap.values());
      });

      this.shelfIds.set(remoteIds);
      return true;
    } catch {
      return false;
    }
  }

  async pushShelfToSupabase(): Promise<boolean> {
    if (!this.supabase.isConfigured()) return false;
    const userId = this.resolveSupabaseUserId();
    if (!userId) return false;

    const savedSet = new Set(this.shelfIds());
    const savedItems = this.items().filter((item) => savedSet.has(item.id));
    if (savedItems.length === 0) return true;

    const payload = savedItems.map((item) => this.toUserMediaRow(item, userId));

    try {
      await this.supabase.upsertRows<SupabaseUserMediaRow>(
        'user_media',
        payload,
        'user_id,media_id'
      );
      return true;
    } catch {
      return false;
    }
  }

  private async fetchBooks(query: string): Promise<MediaItem[]> {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=12`;
    const response = await firstValueFrom(this.http.get<OpenLibraryResponse>(url));
    const docs = response?.docs ?? [];

    return docs
      .filter((doc) => Boolean(doc.title))
      .map((doc, index) => ({
        id: doc.key ? `ol-${doc.key.replace(/\W+/g, '-')}` : `ol-${index}-${doc.title}`,
        externalId: doc.key ?? `ol-${index}`,
        title: doc.title!.trim(),
        creator: doc.author_name?.join(', ') || 'Autor nao informado',
        category: 'books' as const,
        coverUrl: doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
          : '',
        year: doc.first_publish_year ? String(doc.first_publish_year) : undefined,
        status: 'backlog' as const,
        userRating: null,
        userReview: null
      }));
  }

  private readonly tmdbKey = '089420bf4c8c53a5df0826d41b885f51';
  private readonly rawgKey = '72b4bb9bdf8540a49bc4cb6be3c30c42';

  private async fetchMovies(query: string): Promise<MediaItem[]> {
    const url = `https://api.themoviedb.org/3/search/movie?api_key=${this.tmdbKey}&language=pt-BR&include_adult=false&page=1&query=${encodeURIComponent(query)}`;
    const res = await firstValueFrom(this.http.get<any>(url));
    const results: any[] = res?.results ?? [];

    return results
      .filter((m) => Boolean(m?.title || m?.original_title))
      .slice(0, 16)
      .map((m) => {
        const title = String(m.title || m.original_title).trim();
        const orig = m.original_title && m.original_title !== title ? String(m.original_title).trim() : '';
        return {
          id: `tmdb-movie-${m.id}`,
          externalId: String(m.id),
          title,
          creator: orig || 'Filme (TMDB)',
          category: 'movies' as const,
          coverUrl: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : '',
          year: m.release_date ? String(m.release_date).slice(0, 4) : undefined,
          description: m.overview ? String(m.overview).trim() : '',
          status: 'backlog' as const,
          userRating: null,
          userReview: null
        };
      });
  }

  private async fetchSeries(query: string): Promise<MediaItem[]> {
    const url = `https://api.themoviedb.org/3/search/tv?api_key=${this.tmdbKey}&language=pt-BR&include_adult=false&page=1&query=${encodeURIComponent(query)}`;
    const res = await firstValueFrom(this.http.get<any>(url));
    const results: any[] = res?.results ?? [];

    return results
      .filter((tv) => Boolean(tv?.name || tv?.original_name))
      .slice(0, 16)
      .map((tv) => {
        const title = String(tv.name || tv.original_name).trim();
        const orig = tv.original_name && tv.original_name !== title ? String(tv.original_name).trim() : '';
        return {
          id: `tmdb-tv-${tv.id}`,
          externalId: String(tv.id),
          title,
          creator: orig || 'S\u00e9rie (TMDB)',
          category: 'series' as const,
          coverUrl: tv.poster_path ? `https://image.tmdb.org/t/p/w500${tv.poster_path}` : '',
          year: tv.first_air_date ? String(tv.first_air_date).slice(0, 4) : undefined,
          description: tv.overview ? String(tv.overview).trim() : '',
          status: 'backlog' as const,
          userRating: null,
          userReview: null
        };
      });
  }

  private async fetchGames(query: string): Promise<MediaItem[]> {
    const url = `https://api.rawg.io/api/games?key=${this.rawgKey}&page_size=16&search=${encodeURIComponent(query)}`;
    const res = await firstValueFrom(this.http.get<any>(url));
    const results: any[] = res?.results ?? [];

    return results
      .filter((g) => Boolean(g?.name))
      .slice(0, 16)
      .map((g) => {
        const genres = Array.isArray(g.genres)
          ? g.genres.map((x: any) => x?.name).filter(Boolean).slice(0, 2).join(', ')
          : '';
        const platforms = Array.isArray(g.platforms)
          ? g.platforms.map((x: any) => x?.platform?.name).filter(Boolean).slice(0, 4).join(' \u2022 ')
          : '';
        return {
          id: `rawg-${g.id}`,
          externalId: String(g.id),
          title: String(g.name).trim(),
          creator: genres || 'Jogo (RAWG)',
          category: 'games' as const,
          coverUrl: g.background_image ? String(g.background_image) : '',
          year: g.released ? String(g.released).slice(0, 4) : undefined,
          description: platforms,
          status: 'backlog' as const,
          userRating: null,
          userReview: null
        };
      });
  }

  async searchRemote(term?: string): Promise<void> {
    const query = (term ?? this.searchQuery()).trim();
    this.searchQuery.set(query);
    this.errorMessage.set(null);

    if (!query) {
      this.remoteResults.set([]);
      return;
    }

    const category = this.activeCategory();
    const seq = ++this.searchSeq;
    this.loading.set(true);

    try {
      let fetched: MediaItem[] = [];
      if (category === 'books') {
        fetched = await this.fetchBooks(query);
      } else if (category === 'movies') {
        fetched = await this.fetchMovies(query);
      } else if (category === 'series') {
        fetched = await this.fetchSeries(query);
      } else if (category === 'games') {
        fetched = await this.fetchGames(query);
      }

      if (seq !== this.searchSeq) return;

      this.remoteCategory.set(category);
      this.remoteResults.set(fetched);
      this.items.update((current) => {
        const remaining = current.filter(
          (item) => item.category !== category || !fetched.some((f) => f.id === item.id)
        );
        return [...fetched, ...remaining];
      });
    } catch {
      if (seq !== this.searchSeq) return;
      this.errorMessage.set(
        'Nao foi possivel consultar o catalogo externo agora. Tente novamente em instantes.'
      );
    } finally {
      if (seq === this.searchSeq) {
        this.loading.set(false);
      }
    }
  }

  exportShelfJson(): string {
    const savedSet = new Set(this.shelfIds());
    const saved = this.items().filter((item) => savedSet.has(item.id));
    return JSON.stringify(
      {
        app: 'ElyMedia',
        version: 1,
        exportedAt: new Date().toISOString(),
        items: saved
      },
      null,
      2
    );
  }

  importShelfJson(raw: string): { ok: boolean; count: number; error?: string } {
    try {
      const parsed = JSON.parse(raw);
      const list: unknown[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.items)
          ? parsed.items
          : [];

      if (list.length === 0) {
        return { ok: false, count: 0, error: 'Arquivo JSON sem itens v\u00e1lidos para importar.' };
      }

      const validCats = new Set(['movies', 'series', 'books', 'games']);
      const validItems: MediaItem[] = [];

      for (const entry of list) {
        if (!entry || typeof entry !== 'object') continue;
        const e = entry as Record<string, any>;
        if (!e['id'] || !e['title'] || !validCats.has(e['category'])) continue;

        validItems.push({
          id: String(e['id']),
          externalId: String(e['externalId'] ?? e['id']),
          title: String(e['title']).trim(),
          creator: String(e['creator'] ?? 'N\u00e3o informado'),
          category: e['category'] as MediaCategory,
          coverUrl: typeof e['coverUrl'] === 'string' ? e['coverUrl'] : '',
          year: e['year'] ? String(e['year']) : undefined,
          description: typeof e['description'] === 'string' ? e['description'] : undefined,
          status: (e['status'] ?? 'backlog') as any,
          userRating: typeof e['userRating'] === 'number' ? e['userRating'] : null,
          userReview: typeof e['userReview'] === 'string' ? e['userReview'] : null,
          ...(typeof e['isFavorite'] === 'boolean' ? { isFavorite: e['isFavorite'] } : {})
        } as MediaItem);
      }

      if (validItems.length === 0) {
        return { ok: false, count: 0, error: 'Nenhum item compat\u00edvel encontrado no backup.' };
      }

      const incomingMap = new Map(validItems.map((i) => [i.id, i]));
      this.items.update((current) => {
        const kept = current.filter((item) => !incomingMap.has(item.id));
        return [...validItems, ...kept];
      });

      this.shelfIds.update((ids) => {
        const set = new Set(ids);
        for (const item of validItems) set.add(item.id);
        return Array.from(set);
      });

      return { ok: true, count: validItems.length };
    } catch {
      return { ok: false, count: 0, error: 'Arquivo inv\u00e1lido. Selecione um backup .json do ElyMedia.' };
    }
  }
}

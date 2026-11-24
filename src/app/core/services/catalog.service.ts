import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export type MediaCategory = 'books' | 'games' | 'movies';

export interface MediaItem {
  id: string;
  title: string;
  creator: string;
  category: MediaCategory;
  year?: string;
  description?: string;
}

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
}

interface OpenLibraryResponse {
  docs?: OpenLibraryDoc[];
}

const INITIAL_ITEMS: MediaItem[] = [
  {
    id: 'book-clean-code',
    title: 'Clean Code',
    creator: 'Robert C. Martin',
    category: 'books',
    year: '2008',
    description: 'Boas práticas de escrita, organização e manutenção de código.'
  },
  {
    id: 'book-pragmatic-programmer',
    title: 'The Pragmatic Programmer',
    creator: 'David Thomas & Andrew Hunt',
    category: 'books',
    year: '1999',
    description: 'Fundamentos práticos para desenvolver software com consistência.'
  },
  {
    id: 'game-zelda-botw',
    title: 'The Legend of Zelda: Breath of the Wild',
    creator: 'Nintendo EPD',
    category: 'games',
    year: '2017',
    description: 'Aventura em mundo aberto com exploração livre e física interativa.'
  },
  {
    id: 'game-hades',
    title: 'Hades',
    creator: 'Supergiant Games',
    category: 'games',
    year: '2020',
    description: 'Roguelike de ação com narrativa integrada ao progresso das corridas.'
  },
  {
    id: 'movie-dune-2',
    title: 'Duna: Parte 2',
    creator: 'Denis Villeneuve',
    category: 'movies',
    year: '2024',
    description: 'Ficção científica épica ambientada em Arrakis.'
  },
  {
    id: 'movie-spiderverse',
    title: 'Homem-Aranha: Através do Aranhaverso',
    creator: 'Joaquim Dos Santos, Kemp Powers & Justin K. Thompson',
    category: 'movies',
    year: '2023',
    description: 'Animação em multiverso com direção de arte marcante.'
  }
];

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);

  readonly activeCategory = signal<MediaCategory>('books');
  readonly searchQuery = signal<string>('');
  readonly loading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly items = signal<MediaItem[]>(INITIAL_ITEMS);
  readonly shelfIds = signal<string[]>([]);

  readonly shelfCount = computed(() => this.shelfIds().length);

  readonly filteredItems = computed(() => {
    const category = this.activeCategory();
    const query = this.searchQuery().trim().toLowerCase();

    return this.items().filter((item) => {
      if (item.category !== category) return false;
      if (!query) return true;

      return (
        item.title.toLowerCase().includes(query) ||
        item.creator.toLowerCase().includes(query) ||
        (item.description?.toLowerCase().includes(query) ?? false)
      );
    });
  });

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

  async searchRemote(term?: string): Promise<void> {
    const query = (term ?? this.searchQuery()).trim();
    this.searchQuery.set(query);
    this.errorMessage.set(null);

    if (!query || this.activeCategory() !== 'books') {
      return;
    }

    this.loading.set(true);
    try {
      const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=12`;
      const response = await firstValueFrom(this.http.get<OpenLibraryResponse>(url));
      const docs = response?.docs ?? [];

      const fetchedBooks: MediaItem[] = docs
        .filter((doc) => Boolean(doc.title))
        .map((doc, index) => ({
          id: doc.key ? `ol-${doc.key.replace(/\W+/g, '-')}` : `ol-${index}-${doc.title}`,
          title: doc.title!.trim(),
          creator: doc.author_name?.join(', ') || 'Autor não informado',
          category: 'books',
          year: doc.first_publish_year ? String(doc.first_publish_year) : undefined
        }));

      this.items.update((current) => {
        const remaining = current.filter(
          (item) => item.category !== 'books' || !fetchedBooks.some((b) => b.id === item.id)
        );
        return [...fetchedBooks, ...remaining];
      });
    } catch {
      this.errorMessage.set(
        'Não foi possível consultar o catálogo externo agora. Exibindo os resultados locais.'
      );
    } finally {
      this.loading.set(false);
    }
  }
}

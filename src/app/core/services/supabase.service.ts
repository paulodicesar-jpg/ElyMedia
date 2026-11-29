import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ChatMember, ChatService } from './chat.service';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  accessToken?: string;
}

export interface SupabaseSessionUser {
  id: string;
  email: string;
  name?: string;
  emailConfirmedAt?: string | null;
}

export interface SupabaseAuthResponse {
  access_token?: string;
  refresh_token?: string;
  user?: {
    id: string;
    email?: string;
    email_confirmed_at?: string | null;
    user_metadata?: {
      name?: string;
      username?: string;
    };
  };
  id?: string;
  email?: string;
  email_confirmed_at?: string | null;
  user_metadata?: {
    name?: string;
    username?: string;
  };
}

export interface SupabaseProfileRow {
  id: string;
  name: string;
  email: string;
  bio: string | null;
  created_at?: string;
}

export type UserMediaStatus = 'backlog' | 'in_progress' | 'completed' | 'dropped';
export type UserMediaType = 'book' | 'game' | 'movie';

export interface SupabaseUserMediaRow {
  id?: string;
  user_id: string;
  media_id: string;
  external_id: string;
  type: UserMediaType;
  title: string;
  subtitle_or_author: string;
  cover_url: string;
  release_year?: string | null;
  description?: string | null;
  status: UserMediaStatus;
  user_rating?: number | null;
  user_review?: string | null;
  updated_at?: string;
}

export interface SupabaseActivityRow {
  id?: string;
  user_id: string;
  media_id: string;
  media_type: string;
  media_title: string;
  media_cover: string;
  action_text: string;
  comment_text?: string | null;
  rating?: number | null;
  created_at?: string;
}

export interface SupabaseActivityLikeRow {
  activity_id: string;
  user_id: string;
  created_at?: string;
}

export interface SupabaseMessageRow {
  id?: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  read_at?: string | null;
  created_at?: string;
}

interface GlobalSupabaseWindow extends Window {
  __ELYMEDIA_SUPABASE__?: Partial<SupabaseConfig>;
}

const SUPABASE_CONFIG_KEY = 'elymedia.supabase.config.v2';

function normalizeKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function loadInitialConfig(): SupabaseConfig {
  try {
    const winConfig = (window as GlobalSupabaseWindow).__ELYMEDIA_SUPABASE__;
    if (winConfig?.url && winConfig?.anonKey) {
      return {
        url: winConfig.url.trim().replace(/\/+$/, ''),
        anonKey: winConfig.anonKey.trim(),
        accessToken: winConfig.accessToken?.trim()
      };
    }

    const raw = localStorage.getItem(SUPABASE_CONFIG_KEY);
    if (!raw) return { url: '', anonKey: '', accessToken: '' };
    const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
    return {
      url: typeof parsed.url === 'string' ? parsed.url.trim().replace(/\/+$/, '') : '',
      anonKey: typeof parsed.anonKey === 'string' ? parsed.anonKey.trim() : '',
      accessToken: typeof parsed.accessToken === 'string' ? parsed.accessToken.trim() : ''
    };
  } catch {
    return { url: '', anonKey: '', accessToken: '' };
  }
}

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  private readonly http = inject(HttpClient);
  private readonly injector = inject(Injector);

  readonly config = signal<SupabaseConfig>(loadInitialConfig());
  readonly syncStatus = signal<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  readonly lastError = signal<string | null>(null);
  readonly profiles = signal<SupabaseProfileRow[]>([]);

  readonly isConfigured = computed(() => {
    const { url, anonKey } = this.config();
    return Boolean(url && anonKey);
  });

  saveConfig(url: string, anonKey: string, accessToken?: string): void {
    const currentToken =
      accessToken !== undefined ? accessToken.trim() : (this.config().accessToken ?? '');
    const normalized: SupabaseConfig = {
      url: url.trim().replace(/\/+$/, ''),
      anonKey: anonKey.trim(),
      accessToken: currentToken
    };

    this.config.set(normalized);
    this.lastError.set(null);
    this.syncStatus.set('idle');

    try {
      localStorage.setItem(SUPABASE_CONFIG_KEY, JSON.stringify(normalized));
    } catch {
      // Ignora erro de armazenamento indisponível
    }
  }

  setAccessToken(accessToken: string): void {
    const current = this.config();
    this.saveConfig(current.url, current.anonKey, accessToken);
  }

  clearConfig(): void {
    this.config.set({ url: '', anonKey: '', accessToken: '' });
    this.lastError.set(null);
    this.syncStatus.set('idle');
    try {
      localStorage.removeItem(SUPABASE_CONFIG_KEY);
    } catch {
      // Ignora erro de armazenamento indisponível
    }
  }

  private buildHeaders(): HttpHeaders {
    const { anonKey, accessToken } = this.config();
    const bearer = accessToken || anonKey;
    return new HttpHeaders({
      apikey: anonKey,
      Authorization: `Bearer ${bearer}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    });
  }

  private buildAuthHeaders(): HttpHeaders {
    const { anonKey } = this.config();
    return new HttpHeaders({
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      'Content-Type': 'application/json'
    });
  }

  async signInWithPassword(
    email: string,
    password: string,
    username?: string
  ): Promise<{ user: SupabaseSessionUser; accessToken: string }> {
    const { url, anonKey } = this.config();
    if (!url || !anonKey) {
      throw new Error('Configure a URL e a anonKey do Supabase antes de entrar.');
    }

    const endpoint = `${url}/auth/v1/token?grant_type=password`;
    const res = await firstValueFrom(
      this.http.post<SupabaseAuthResponse>(
        endpoint,
        { email: email.trim(), password },
        { headers: this.buildAuthHeaders() }
      )
    );

    const rawUser = res.user ?? res;
    if (!rawUser?.id) {
      throw new Error('Resposta de autenticação inválida do Supabase.');
    }

    const token = res.access_token ?? '';
    if (token) {
      this.setAccessToken(token);
    }

    const resolvedName =
      username?.trim() ||
      rawUser.user_metadata?.username ||
      rawUser.user_metadata?.name ||
      (rawUser.email ?? email.trim()).split('@')[0];

    return {
      accessToken: token,
      user: {
        id: rawUser.id,
        email: rawUser.email ?? email.trim(),
        name: resolvedName,
        emailConfirmedAt: rawUser.email_confirmed_at ?? null
      }
    };
  }

  async signUpWithEmail(
    email: string,
    password: string,
    username: string,
    emailRedirectTo?: string
  ): Promise<{
    needsEmailVerification: boolean;
    user: SupabaseSessionUser | null;
    accessToken: string;
  }> {
    const { url, anonKey } = this.config();
    if (!url || !anonKey) {
      throw new Error('Configure a URL e a anonKey do Supabase antes de cadastrar.');
    }

    const cleanUsername = username.trim();
    const endpoint = `${url}/auth/v1/signup`;
    const body: Record<string, unknown> = {
      email: email.trim(),
      password,
      data: {
        name: cleanUsername,
        username: cleanUsername
      }
    };
    if (emailRedirectTo?.trim()) {
      body['email_redirect_to'] = emailRedirectTo.trim();
    }

    const res = await firstValueFrom(
      this.http.post<SupabaseAuthResponse>(endpoint, body, { headers: this.buildAuthHeaders() })
    );

    const rawUser = res.user ?? (res.id ? res : undefined);
    const token = res.access_token ?? '';

    if (token) {
      this.setAccessToken(token);
    }

    return {
      needsEmailVerification: !token,
      accessToken: token,
      user: rawUser?.id
        ? {
            id: rawUser.id,
            email: rawUser.email ?? email.trim(),
            name: cleanUsername || rawUser.user_metadata?.name || email.trim().split('@')[0],
            emailConfirmedAt: rawUser.email_confirmed_at ?? null
          }
        : null
    };
  }

  async sendEmailToken(email: string, username?: string, emailRedirectTo?: string): Promise<void> {
    const { url, anonKey } = this.config();
    if (!url || !anonKey) {
      throw new Error('Configure a URL e a anonKey do Supabase.');
    }

    const endpoint = `${url}/auth/v1/otp`;
    const cleanUsername = username?.trim();
    const body: Record<string, unknown> = {
      email: email.trim(),
      create_user: true,
      data: cleanUsername ? { name: cleanUsername, username: cleanUsername } : {}
    };
    if (emailRedirectTo?.trim()) {
      body['email_redirect_to'] = emailRedirectTo.trim();
    }

    await firstValueFrom(
      this.http.post<void>(endpoint, body, { headers: this.buildAuthHeaders() })
    );
  }

  async verifyEmailToken(
    email: string,
    token: string,
    username?: string
  ): Promise<{ user: SupabaseSessionUser; accessToken: string }> {
    const { url, anonKey } = this.config();
    if (!url || !anonKey) {
      throw new Error('Configure a URL e a anonKey do Supabase.');
    }

    const endpoint = `${url}/auth/v1/verify`;
    const res = await firstValueFrom(
      this.http.post<SupabaseAuthResponse>(
        endpoint,
        {
          email: email.trim(),
          token: token.trim(),
          type: 'email'
        },
        { headers: this.buildAuthHeaders() }
      )
    );

    const rawUser = res.user ?? res;
    if (!rawUser?.id) {
      throw new Error('Token inválido ou expirado.');
    }

    const accessToken = res.access_token ?? '';
    if (accessToken) {
      this.setAccessToken(accessToken);
    }

    const resolvedName =
      username?.trim() ||
      rawUser.user_metadata?.username ||
      rawUser.user_metadata?.name ||
      (rawUser.email ?? email.trim()).split('@')[0];

    return {
      accessToken,
      user: {
        id: rawUser.id,
        email: rawUser.email ?? email.trim(),
        name: resolvedName,
        emailConfirmedAt: rawUser.email_confirmed_at ?? null
      }
    };
  }

  async resendVerificationEmail(email: string): Promise<void> {
    const { url, anonKey } = this.config();
    if (!url || !anonKey) {
      throw new Error('Configure a URL e a anonKey do Supabase.');
    }

    const endpoint = `${url}/auth/v1/resend`;
    await firstValueFrom(
      this.http.post<void>(
        endpoint,
        { type: 'signup', email: email.trim() },
        { headers: this.buildAuthHeaders() }
      )
    );
  }

  async fetchProfiles(): Promise<SupabaseProfileRow[]> {
    if (!this.isConfigured()) return [];

    const rows = await this.selectRows<SupabaseProfileRow>(
      'profiles',
      'select=id,name,email,bio,created_at&order=name.asc'
    );
    this.profiles.set(rows);
    return rows;
  }

  async syncProfilesWithChat(includeNewProfiles = true): Promise<SupabaseProfileRow[]> {
    const rows = await this.fetchProfiles();
    if (rows.length === 0) return rows;

    const chat = this.injector.get(ChatService);
    const currentMembers = chat.members();

    const updatedMembers: ChatMember[] = currentMembers.map((member) => {
      const matched = rows.find((p) => {
        const emailPrefix = normalizeKey(p.email.split('@')[0] ?? '');
        const pName = normalizeKey(p.name);
        const mName = normalizeKey(member.name);
        const mHandle = normalizeKey(member.handle);
        return (
          p.id === member.profileId ||
          p.id === member.id ||
          pName === mName ||
          emailPrefix === mHandle ||
          pName === mHandle
        );
      });

      return matched ? { ...member, profileId: matched.id } : member;
    });

    if (includeNewProfiles) {
      const existingUuids = new Set(
        updatedMembers
          .map((m) => m.profileId ?? m.id)
          .filter((id): id is string => Boolean(id))
      );

      for (const profile of rows) {
        if (existingUuids.has(profile.id)) continue;
        const handleSlug =
          normalizeKey(profile.email.split('@')[0] || profile.name)
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || profile.id.slice(0, 8);

        updatedMembers.push({
          id: profile.id,
          profileId: profile.id,
          name: profile.name,
          handle: handleSlug,
          status: profile.bio?.trim() || 'Membro da comunidade',
          favoriteMedia: 'ElyMedia'
        });
        existingUuids.add(profile.id);
      }
    }

    chat.members.set(updatedMembers);
    return rows;
  }

  async selectRows<T>(table: string, queryString = 'select=*'): Promise<T[]> {
    const { url } = this.config();
    if (!this.isConfigured()) {
      throw new Error('Supabase não configurado (url ou anonKey ausentes).');
    }

    this.syncStatus.set('syncing');
    this.lastError.set(null);

    try {
      const endpoint = `${url}/rest/v1/${table}?${queryString}`;
      const rows = await firstValueFrom(
        this.http.get<T[]>(endpoint, { headers: this.buildHeaders() })
      );
      this.syncStatus.set('synced');
      return rows ?? [];
    } catch (err) {
      this.syncStatus.set('error');
      this.lastError.set(
        err instanceof Error ? err.message : `Falha ao consultar tabela "${table}".`
      );
      throw err;
    }
  }

  async upsertRows<T>(table: string, payload: T | T[], onConflict?: string): Promise<T[]> {
    const { url } = this.config();
    if (!this.isConfigured()) {
      throw new Error('Supabase não configurado (url ou anonKey ausentes).');
    }

    this.syncStatus.set('syncing');
    this.lastError.set(null);

    try {
      const conflictParam = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : '';
      const endpoint = `${url}/rest/v1/${table}${conflictParam}`;
      const rows = await firstValueFrom(
        this.http.post<T[]>(endpoint, payload, { headers: this.buildHeaders() })
      );
      this.syncStatus.set('synced');
      return rows ?? [];
    } catch (err) {
      this.syncStatus.set('error');
      this.lastError.set(
        err instanceof Error ? err.message : `Falha ao salvar na tabela "${table}".`
      );
      throw err;
    }
  }

  async deleteRows(table: string, filterQuery: string): Promise<void> {
    const { url } = this.config();
    if (!this.isConfigured()) {
      throw new Error('Supabase não configurado (url ou anonKey ausentes).');
    }

    this.syncStatus.set('syncing');
    this.lastError.set(null);

    try {
      const endpoint = `${url}/rest/v1/${table}?${filterQuery}`;
      await firstValueFrom(this.http.delete<void>(endpoint, { headers: this.buildHeaders() }));
      this.syncStatus.set('synced');
    } catch (err) {
      this.syncStatus.set('error');
      this.lastError.set(
        err instanceof Error ? err.message : `Falha ao excluir em "${table}".`
      );
      throw err;
    }
  }
}

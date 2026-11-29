import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { EmailService, normalizeEmailForUniqueness } from './email.service';
import { SupabaseService } from './supabase.service';

export interface ActiveUserSession {
  id: string;
  name: string;
  email: string;
  handle: string;
  roleLabel: string;
  bio: string;
  avatarUrl?: string;
  avatarZoom?: number;
  emailVerified?: boolean;
}

const SESSION_STORAGE_KEY = 'elymedia.session.v2';

interface PersistedSession {
  user: ActiveUserSession | null;
  signedOut: boolean;
}

function formatFallbackNameFromEmail(email?: string | null): string {
  const localPart = (email || '').split('@')[0]?.trim() || '';
  if (!localPart) return 'Membro';
  const spaced = localPart.replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!spaced) return 'Membro';
  return spaced
    .split(' ')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1).toLowerCase() : ''))
    .filter(Boolean)
    .join(' ');
}

function toHandle(value: string): string {
  return (
    value
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'membro'
  );
}

function clampZoom(value?: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 1;
  return Math.min(2.5, Math.max(0.6, Number(value.toFixed(2))));
}

const LOCAL_DEFAULT_USER_ID = 'local-member';
const LOCAL_DEFAULT_NAME = 'Paulo Cesar';

function buildDefaultLocalUser(): ActiveUserSession {
  const saved = loadSavedProfile(LOCAL_DEFAULT_USER_ID, '');
  const resolvedName = saved?.name?.trim() || LOCAL_DEFAULT_NAME;
  return {
    id: LOCAL_DEFAULT_USER_ID,
    name: resolvedName,
    email: '',
    handle: toHandle(resolvedName),
    roleLabel: 'Estante local',
    bio:
      saved?.bio !== undefined
        ? saved.bio
        : 'Guardando minhas midias, notas e criticas localmente.',
    avatarUrl: saved?.avatarUrl ? saved.avatarUrl : undefined,
    avatarZoom: clampZoom(saved?.avatarZoom),
    emailVerified: true
  };
}

function loadSession(): PersistedSession {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return { user: buildDefaultLocalUser(), signedOut: false };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedSession>;
    const rawUser = parsed.user;
    if (!rawUser || typeof rawUser.id !== 'string' || !rawUser.id.trim() || parsed.signedOut) {
      return { user: buildDefaultLocalUser(), signedOut: false };
    }
    const saved = loadSavedProfile(rawUser.id, rawUser.email);
    const resolvedName =
      saved?.name?.trim() ||
      (typeof rawUser.name === 'string' && rawUser.name.trim()) ||
      formatFallbackNameFromEmail(rawUser.email);

    const validUser: ActiveUserSession = {
      id: rawUser.id.trim(),
      name: resolvedName,
      email: typeof rawUser.email === 'string' ? rawUser.email.trim() : '',
      handle: toHandle(resolvedName),
      roleLabel: typeof rawUser.roleLabel === 'string' && rawUser.roleLabel.trim() ? rawUser.roleLabel : 'Conta verificada',
      bio:
        saved?.bio !== undefined
          ? saved.bio
          : typeof rawUser.bio === 'string' && rawUser.bio.trim()
            ? rawUser.bio
            : 'Explorando livros, jogos e filmes no ElyMedia.',
      avatarUrl:
        saved?.avatarUrl !== undefined
          ? saved.avatarUrl || undefined
          : typeof rawUser.avatarUrl === 'string' && rawUser.avatarUrl.trim()
            ? rawUser.avatarUrl
            : undefined,
      avatarZoom: clampZoom(
        saved?.avatarZoom !== undefined ? saved.avatarZoom : rawUser.avatarZoom
      ),
      emailVerified: Boolean(rawUser.emailVerified)
    };

    return {
      user: validUser,
      signedOut: false
    };
  } catch {
    return { user: buildDefaultLocalUser(), signedOut: false };
  }
}

const PROFILE_STORAGE_PREFIX = 'elymedia.profile.v1';

interface SavedProfileData {
  name?: string;
  bio?: string;
  avatarUrl?: string;
  avatarZoom?: number;
}

function profileKeysFor(id?: string | null, email?: string | null): string[] {
  const keys: string[] = [];
  const cleanId = id?.trim();
  const cleanEmail = email ? normalizeEmailForUniqueness(email) : '';
  if (cleanId) keys.push(`${PROFILE_STORAGE_PREFIX}:id:${cleanId}`);
  if (cleanEmail) keys.push(`${PROFILE_STORAGE_PREFIX}:email:${cleanEmail}`);
  return keys;
}

function loadSavedProfile(id?: string | null, email?: string | null): SavedProfileData | null {
  try {
    for (const k of profileKeysFor(id, email)) {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as SavedProfileData;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignora erro de armazenamento
  }
  return null;
}

function saveProfileData(id: string | null | undefined, email: string | null | undefined, data: SavedProfileData): void {
  try {
    const payload = JSON.stringify(data);
    for (const k of profileKeysFor(id, email)) {
      localStorage.setItem(k, payload);
    }
  } catch {
    // Ignora erro de armazenamento
  }
}

function clearProfileData(id?: string | null, email?: string | null): void {
  try {
    for (const k of profileKeysFor(id, email)) {
      localStorage.removeItem(k);
    }
  } catch {
    // Ignora erro de armazenamento
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SupabaseService);
  private readonly emailService = inject(EmailService);
  private readonly initial = loadSession();

  readonly currentUser = signal<ActiveUserSession | null>(this.initial.user);
  readonly signedOut = signal<boolean>(this.initial.signedOut);
  readonly isAuthenticated = computed(
    () => !this.signedOut() && Boolean(this.currentUser()?.id?.trim())
  );

  readonly users = computed<ActiveUserSession[]>(() => {
    const list: ActiveUserSession[] = [];
    const active = this.currentUser();
    if (active?.id?.trim()) {
      list.push(active);
    }
    for (const profile of this.supabase.profiles()) {
      if (list.some((item) => item.id === profile.id)) continue;
      list.push({
        id: profile.id,
        name: profile.name,
        email: profile.email,
        handle: toHandle(profile.name || profile.email.split('@')[0] || 'membro'),
        roleLabel: 'Membro da comunidade',
        bio: profile.bio?.trim() || 'Membro da comunidade ElyMedia.',
        avatarZoom: 1
      });
    }
    return list;
  });

  constructor() {
    effect(() => {
      const payload: PersistedSession = {
        user: this.isAuthenticated() ? this.currentUser() : null,
        signedOut: !this.isAuthenticated()
      };
      try {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignora erro de armazenamento indisponível
      }
    });
  }

  setAuthenticatedUser(params: {
    id: string;
    email: string;
    name?: string;
    avatarUrl?: string;
    avatarZoom?: number;
    emailVerified?: boolean;
  }): void {
    const cleanId = params.id.trim();
    const cleanEmail = params.email.trim();
    if (!cleanId) return;

    const existing = this.currentUser();
    const saved = loadSavedProfile(cleanId, cleanEmail);

    const preservedAvatar =
      params.avatarUrl !== undefined
        ? params.avatarUrl
        : saved?.avatarUrl !== undefined
          ? saved.avatarUrl
          : existing?.id === cleanId
            ? existing.avatarUrl
            : undefined;

    const preservedZoom = clampZoom(
      params.avatarZoom !== undefined
        ? params.avatarZoom
        : saved?.avatarZoom !== undefined
          ? saved.avatarZoom
          : existing?.id === cleanId
            ? existing.avatarZoom
            : 1
    );

    const preservedBio =
      saved?.bio !== undefined
        ? saved.bio
        : existing?.id === cleanId && existing.bio
          ? existing.bio
          : 'Explorando livros, jogos e filmes no ElyMedia.';

    const baseName =
      params.name?.trim() ||
      saved?.name?.trim() ||
      (existing?.id === cleanId ? existing.name : '') ||
      formatFallbackNameFromEmail(cleanEmail);

    const nextUser: ActiveUserSession = {
      id: cleanId,
      name: baseName,
      email: cleanEmail,
      handle: toHandle(baseName),
      roleLabel: 'Conta verificada',
      bio: preservedBio,
      avatarUrl: preservedAvatar || undefined,
      avatarZoom: preservedZoom,
      emailVerified: Boolean(params.emailVerified)
    };

    this.currentUser.set(nextUser);
    this.signedOut.set(false);
    saveProfileData(cleanId, cleanEmail, {
      name: nextUser.name,
      bio: nextUser.bio,
      avatarUrl: nextUser.avatarUrl,
      avatarZoom: nextUser.avatarZoom
    });
  }

  updateProfile(updates: { name: string; bio: string; avatarUrl?: string; avatarZoom?: number }): void {
    const current = this.currentUser();
    if (!current) return;

    const cleanName = updates.name.trim() || current.name;
    const cleanBio = updates.bio.trim();
    const cleanAvatar = updates.avatarUrl !== undefined ? updates.avatarUrl.trim() : current.avatarUrl;
    const cleanZoom = clampZoom(updates.avatarZoom !== undefined ? updates.avatarZoom : current.avatarZoom);

    const updated: ActiveUserSession = {
      ...current,
      name: cleanName,
      handle: toHandle(cleanName),
      bio: cleanBio,
      avatarUrl: cleanAvatar || undefined,
      avatarZoom: cleanZoom
    };

    this.currentUser.set(updated);
    saveProfileData(updated.id, updated.email, {
      name: updated.name,
      bio: updated.bio,
      avatarUrl: updated.avatarUrl,
      avatarZoom: updated.avatarZoom
    });
  }

    deleteCurrentAccount(): void {
    const current = this.currentUser();
    if (current?.email) {
      this.emailService.forgetEmail(current.email);
      try {
        const raw = localStorage.getItem('elymedia.local.creds.v1');
        if (raw) {
          const creds = JSON.parse(raw);
          delete creds[normalizeEmailForUniqueness(current.email)];
          localStorage.setItem('elymedia.local.creds.v1', JSON.stringify(creds));
        }
      } catch {
        // Ignora erro de armazenamento
      }
    }
    clearProfileData(current?.id, current?.email);
    if (current?.id) {
      try {
        localStorage.removeItem(`elymedia.shelfIds.v1:${current.id}`);
        localStorage.removeItem(`elymedia.catalogItems.v1:${current.id}`);
      } catch {
        // Ignora erro de armazenamento indisponivel
      }
    }
    this.signOut();
  }

  signOut(): void {
    const localUser = buildDefaultLocalUser();
    this.signedOut.set(false);
    this.currentUser.set(localUser);
    this.supabase.setAccessToken('');
    try {
      localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({ user: localUser, signedOut: false })
      );
    } catch {
      // Ignora erro de armazenamento indisponivel
    }
  }

  logout(): void {
    this.signOut();
  }
}

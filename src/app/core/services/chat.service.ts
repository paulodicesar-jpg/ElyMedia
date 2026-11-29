import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { SupabaseMessageRow, SupabaseService } from './supabase.service';

export interface ChatMember {
  id: string;
  profileId?: string;
  name: string;
  handle: string;
  status: string;
  favoriteMedia: string;
}

export interface ChatMessage {
  id: string;
  memberId: string;
  sender: 'me' | 'them';
  text: string;
  time: string;
  readAt?: string | null;
}

const CHAT_STORAGE_KEY = 'elymedia.chatMessages.v2';
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: string | undefined | null): value is string {
  return Boolean(value && UUID_PATTERN.test(value.trim()));
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function formatMessageTime(isoDate?: string): string {
  if (!isoDate) {
    return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

const INITIAL_MEMBERS: ChatMember[] = [];

const INITIAL_MESSAGES: Record<string, ChatMessage[]> = {};

function loadSavedMessages(): Record<string, ChatMessage[]> {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return INITIAL_MESSAGES;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : INITIAL_MESSAGES;
  } catch {
    return INITIAL_MESSAGES;
  }
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly supabase = inject(SupabaseService);
  private readonly auth = inject(AuthService);

  readonly members = signal<ChatMember[]>(INITIAL_MEMBERS);
  readonly selectedMemberId = signal<string>(INITIAL_MEMBERS[0]?.id ?? '');
  readonly messagesByMember = signal<Record<string, ChatMessage[]>>(loadSavedMessages());

  readonly selectedMember = computed(() => {
    const id = this.selectedMemberId();
    return this.members().find((m) => m.id === id) ?? this.members()[0] ?? null;
  });

  readonly currentMessages = computed(() => {
    const id = this.selectedMemberId();
    return this.messagesByMember()[id] ?? [];
  });

  constructor() {
    effect(() => {
      const currentMessages = this.messagesByMember();
      try {
        localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(currentMessages));
      } catch {
        // Ignora erro de armazenamento indisponível
      }
    });
  }

  private resolveCurrentUserUuid(): string | null {
    const id = this.auth.currentUser()?.id?.trim();
    return isUuid(id) ? id : null;
  }

  private resolveMemberUuid(member: ChatMember): string | null {
    if (isUuid(member.profileId)) return member.profileId;
    if (isUuid(member.id)) return member.id;
    return null;
  }

  setMemberProfileId(memberId: string, profileId: string): void {
    if (!isUuid(profileId)) return;
    this.members.update((current) =>
      current.map((m) => (m.id === memberId ? { ...m, profileId } : m))
    );
  }

  selectMember(memberId: string): void {
    this.selectedMemberId.set(memberId);
  }

  sendMessage(rawText: string): boolean {
    const text = rawText.trim();
    if (!text || text.length > 2000) return false;

    const member = this.selectedMember();
    if (!member) return false;

    const currentUserUuid = this.resolveCurrentUserUuid();
    const receiverUuid = this.resolveMemberUuid(member);
    const canSync =
      this.supabase.isConfigured() &&
      Boolean(currentUserUuid) &&
      Boolean(receiverUuid) &&
      currentUserUuid !== receiverUuid;

    const messageId = canSync ? generateUuid() : `msg-${Date.now()}`;
    const time = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const newMessage: ChatMessage = {
      id: messageId,
      memberId: member.id,
      sender: 'me',
      text,
      time,
      readAt: null
    };

    this.messagesByMember.update((current) => {
      const existing = current[member.id] ?? [];
      return {
        ...current,
        [member.id]: [...existing, newMessage]
      };
    });

    if (canSync && currentUserUuid && receiverUuid) {
      void this.pushMessageToSupabase({
        id: messageId,
        sender_id: currentUserUuid,
        receiver_id: receiverUuid,
        content: text
      });
    }

    return true;
  }

  async pullMessagesFromSupabase(): Promise<boolean> {
    if (!this.supabase.isConfigured()) return false;
    const currentUserUuid = this.resolveCurrentUserUuid();
    if (!currentUserUuid) return false;

    try {
      const encodedUser = encodeURIComponent(currentUserUuid);
      const rows = await this.supabase.selectRows<SupabaseMessageRow>(
        'messages',
        `or=(sender_id.eq.${encodedUser},receiver_id.eq.${encodedUser})&select=id,sender_id,receiver_id,content,read_at,created_at&order=created_at.asc`
      );

      const memberByUuid = new Map<string, ChatMember>();
      for (const m of this.members()) {
        const uuid = this.resolveMemberUuid(m);
        if (uuid) memberByUuid.set(uuid, m);
      }

      const grouped: Record<string, ChatMessage[]> = { ...this.messagesByMember() };

      for (const row of rows) {
        const isSenderMe = row.sender_id === currentUserUuid;
        const peerUuid = isSenderMe ? row.receiver_id : row.sender_id;
        let peer = memberByUuid.get(peerUuid);

        if (!peer) {
          peer = {
            id: peerUuid,
            profileId: peerUuid,
            name: `Membro ${peerUuid.slice(0, 8)}`,
            handle: `membro-${peerUuid.slice(0, 8)}`,
            status: 'Conectado via Supabase',
            favoriteMedia: 'ElyMedia'
          };
          memberByUuid.set(peerUuid, peer);
          this.members.update((curr) => [...curr, peer!]);
        }

        const mappedMsg: ChatMessage = {
          id: row.id ?? generateUuid(),
          memberId: peer.id,
          sender: isSenderMe ? 'me' : 'them',
          text: row.content,
          time: formatMessageTime(row.created_at),
          readAt: row.read_at ?? null
        };

        const existing = grouped[peer.id] ?? [];
        if (!existing.some((m) => m.id === mappedMsg.id)) {
          grouped[peer.id] = [...existing, mappedMsg];
        }
      }

      this.messagesByMember.set(grouped);
      return true;
    } catch {
      return false;
    }
  }

  async pushMessageToSupabase(payload: SupabaseMessageRow): Promise<boolean> {
    if (!this.supabase.isConfigured()) return false;
    if (!isUuid(payload.sender_id) || !isUuid(payload.receiver_id)) return false;
    if (payload.sender_id === payload.receiver_id) return false;

    const trimmed = payload.content.trim();
    if (!trimmed || trimmed.length > 2000) return false;

    try {
      await this.supabase.upsertRows<SupabaseMessageRow>(
        'messages',
        { ...payload, content: trimmed },
        'id'
      );
      return true;
    } catch {
      return false;
    }
  }

  async deleteMessage(messageId: string): Promise<void> {
    const memberId = this.selectedMemberId();
    this.messagesByMember.update((current) => {
      const existing = current[memberId] ?? [];
      return {
        ...current,
        [memberId]: existing.filter((m) => m.id !== messageId)
      };
    });

    const currentUserUuid = this.resolveCurrentUserUuid();
    if (this.supabase.isConfigured() && currentUserUuid && isUuid(messageId)) {
      const encodedId = encodeURIComponent(messageId);
      const encodedSender = encodeURIComponent(currentUserUuid);
      void this.supabase.deleteRows(
        'messages',
        `id=eq.${encodedId}&sender_id=eq.${encodedSender}`
      );
    }
  }
}

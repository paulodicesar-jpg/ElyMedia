import { Injectable, computed, signal } from '@angular/core';

export interface ChatMember {
  id: string;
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
}

const INITIAL_MEMBERS: ChatMember[] = [
  {
    id: 'marina-silva',
    name: 'Marina Silva',
    handle: 'marina-silva',
    status: 'Jogando Hades',
    favoriteMedia: 'Hades • Clean Code'
  },
  {
    id: 'lucas-andrade',
    name: 'Lucas Andrade',
    handle: 'lucas-andrade',
    status: 'Vendo Duna: Parte 2',
    favoriteMedia: 'Duna: Parte 2 • The Pragmatic Programmer'
  },
  {
    id: 'camila-rocha',
    name: 'Camila Rocha',
    handle: 'camila-rocha',
    status: 'Lendo ficção científica',
    favoriteMedia: 'Homem-Aranha: Através do Aranhaverso'
  }
];

const INITIAL_MESSAGES: Record<string, ChatMessage[]> = {
  'marina-silva': [
    {
      id: 'm-1',
      memberId: 'marina-silva',
      sender: 'them',
      text: 'Oi Paulo! Já salvou algum item novo na estante hoje?',
      time: '19:10'
    },
    {
      id: 'm-2',
      memberId: 'marina-silva',
      sender: 'me',
      text: 'Tô reconstruindo o ElyMedia por etapas e testando as rotas.',
      time: '19:12'
    }
  ],
  'lucas-andrade': [
    {
      id: 'm-3',
      memberId: 'lucas-andrade',
      sender: 'them',
      text: 'Se for colocar recomendações de filmes no mural, manda ver!',
      time: '18:40'
    }
  ],
  'camila-rocha': [
    {
      id: 'm-4',
      memberId: 'camila-rocha',
      sender: 'them',
      text: 'E aí, qual livro você recomenda para começar?',
      time: '17:55'
    }
  ]
};

@Injectable({ providedIn: 'root' })
export class ChatService {
  readonly members = signal<ChatMember[]>(INITIAL_MEMBERS);
  readonly selectedMemberId = signal<string>(INITIAL_MEMBERS[0].id);
  readonly messagesByMember = signal<Record<string, ChatMessage[]>>(INITIAL_MESSAGES);

  readonly selectedMember = computed(() => {
    const id = this.selectedMemberId();
    return this.members().find((m) => m.id === id) ?? this.members()[0];
  });

  readonly currentMessages = computed(() => {
    const id = this.selectedMemberId();
    return this.messagesByMember()[id] ?? [];
  });

  selectMember(memberId: string): void {
    this.selectedMemberId.set(memberId);
  }

  sendMessage(rawText: string): boolean {
    const text = rawText.trim();
    if (!text) return false;

    const memberId = this.selectedMemberId();
    const now = new Date();
    const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const newMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      memberId,
      sender: 'me',
      text,
      time
    };

    this.messagesByMember.update((current) => {
      const existing = current[memberId] ?? [];
      return {
        ...current,
        [memberId]: [...existing, newMessage]
      };
    });

    return true;
  }
}

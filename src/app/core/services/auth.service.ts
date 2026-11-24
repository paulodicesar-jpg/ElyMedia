import { Injectable, signal } from '@angular/core';

export interface ActiveUser {
  id: string;
  name: string;
  handle: string;
  roleLabel: string;
  bio: string;
}

export const AVAILABLE_USERS: ActiveUser[] = [
  {
    id: 'paulo-cesar',
    name: 'Paulo Cesar',
    handle: 'paulo-cesar',
    roleLabel: 'Criador da Estante',
    bio: 'Explorando livros de engenharia de software, jogos de ação e ficção científica.'
  },
  {
    id: 'marina-silva',
    name: 'Marina Silva',
    handle: 'marina-silva',
    roleLabel: 'Membro da Comunidade',
    bio: 'Acompanhando roguelikes, romances e trilhas sonoras.'
  },
  {
    id: 'lucas-andrade',
    name: 'Lucas Andrade',
    handle: 'lucas-andrade',
    roleLabel: 'Membro da Comunidade',
    bio: 'Fã de cinema de ficção científica, direção de arte e leitura técnica.'
  }
];

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly users = signal<ActiveUser[]>(AVAILABLE_USERS);
  readonly currentUser = signal<ActiveUser>(AVAILABLE_USERS[0]);
  readonly signedOut = signal<boolean>(false);

  switchUser(userId: string): void {
    const found = this.users().find((u) => u.id === userId || u.handle === userId);
    if (found) {
      this.currentUser.set(found);
      this.signedOut.set(false);
    }
  }

  loginWithForm(nameInput: string, userId: string): void {
    const trimmedName = nameInput.trim();
    const base = this.users().find((u) => u.id === userId) ?? this.users()[0];

    if (trimmedName) {
      const slug =
        trimmedName
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || base.handle;

      this.currentUser.set({
        id: base.id,
        name: trimmedName,
        handle: slug,
        roleLabel: base.roleLabel,
        bio: base.bio
      });
    } else {
      this.currentUser.set(base);
    }

    this.signedOut.set(false);
  }

  logout(): void {
    this.signedOut.set(true);
  }
}

import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService, MediaCategory, MediaItem } from '../../core/services/catalog.service';
import { ChatService } from '../../core/services/chat.service';
import { WallService } from '../../core/services/wall.service';

interface MemberProfileData {
  id: string;
  name: string;
  handle: string;
  roleLabel: string;
  bio: string;
  featuredIds: string[];
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-card profile-page">
      <header class="profile-hero">
        <div class="avatar-circle" aria-hidden="true">{{ initials() }}</div>

        <div class="profile-main">
          <div class="profile-top-row">
            <div>
              <h1>{{ profile().name }}</h1>
              <p class="handle">&#64;{{ profile().handle }} • {{ profile().roleLabel }}</p>
            </div>

            <div class="profile-actions">
              @if (isCurrentUser()) {
                <a class="btn-secondary action-btn" routerLink="/login">Trocar conta</a>
                <a class="btn-primary action-btn" routerLink="/estante">Gerenciar estante</a>
              } @else {
                <button type="button" class="btn-primary action-btn" (click)="openChat()">
                  Conversar no chat
                </button>
              }
            </div>
          </div>

          <p class="bio">{{ profile().bio }}</p>

          <div class="stats-row">
            <div class="stat-pill">
              <strong>{{ shelfItems().length }}</strong>
              <span>{{ shelfItems().length === 1 ? 'item na estante' : 'itens na estante' }}</span>
            </div>
            <div class="stat-pill">
              <strong>{{ memberPosts().length }}</strong>
              <span>{{ memberPosts().length === 1 ? 'postagem no mural' : 'postagens no mural' }}</span>
            </div>
          </div>
        </div>
      </header>

      <div class="profile-sections">
        <section class="panel">
          <div class="panel-header">
            <h2>Estante em destaque</h2>
            <a class="panel-link" routerLink="/explorar">+ Explorar títulos</a>
          </div>

          @if (shelfItems().length === 0) {
            <p class="empty-msg">Nenhum item na estante deste membro no momento.</p>
          } @else {
            <div class="shelf-list">
              @for (item of shelfItems(); track item.id) {
                <article class="mini-card">
                  <div class="mini-top">
                    <span class="badge">{{ getCategoryLabel(item.category) }}</span>
                    @if (item.year) {
                      <span class="year">{{ item.year }}</span>
                    }
                  </div>
                  <h3 class="mini-title">{{ item.title }}</h3>
                  <p class="mini-creator">{{ item.creator }}</p>
                </article>
              }
            </div>
          }
        </section>

        <section class="panel">
          <div class="panel-header">
            <h2>Atividade no mural</h2>
            <a class="panel-link" routerLink="/mural">Ver mural completo</a>
          </div>

          @if (memberPosts().length === 0) {
            <p class="empty-msg">Este membro ainda não publicou no mural.</p>
          } @else {
            <div class="posts-stack">
              @for (post of memberPosts(); track post.id) {
                <article class="mini-card">
                  <div class="mini-top">
                    <span class="badge">{{ getCategoryLabel(post.category) }}</span>
                    <span class="year">{{ post.createdAt }}</span>
                  </div>
                  <p class="post-text">{{ post.content }}</p>
                  <span class="likes-meta">{{ post.likes }} {{ post.likes === 1 ? 'curtida' : 'curtidas' }}</span>
                </article>
              }
            </div>
          }
        </section>
      </div>
    </section>
  `,
  styles: [`
    .profile-hero {
      display: flex;
      flex-wrap: wrap;
      gap: 20px;
      align-items: flex-start;
      padding-bottom: 24px;
      border-bottom: 1px solid #1f2937;
    }
    .avatar-circle {
      width: 68px;
      height: 68px;
      border-radius: 50%;
      background: rgba(245, 158, 11, 0.16);
      border: 2px solid #f59e0b;
      color: #fbbf24;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.45rem;
      font-weight: 800;
      flex-shrink: 0;
    }
    .profile-main { flex: 1 1 420px; }
    .profile-top-row {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: 14px;
    }
    h1 { margin: 0 0 4px; font-size: 1.75rem; }
    .handle { margin: 0; color: #94a3b8; font-size: 0.9rem; }
    .profile-actions { display: flex; flex-wrap: wrap; gap: 10px; }
    .action-btn { margin-top: 0; cursor: pointer; border: none; }
    .bio {
      margin: 14px 0;
      color: #e2e8f0;
      line-height: 1.55;
      max-width: 72ch;
    }
    .stats-row { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; }
    .stat-pill {
      display: flex;
      align-items: baseline;
      gap: 6px;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 0.88rem;
      color: #cbd5e1;
    }
    .stat-pill strong { color: #fbbf24; font-size: 1rem; }
    .profile-sections {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 20px;
      margin-top: 24px;
    }
    .panel {
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 10px;
      padding: 18px;
    }
    .panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }
    h2 { margin: 0; font-size: 1.15rem; }
    .panel-link { color: #fbbf24; text-decoration: none; font-size: 0.86rem; font-weight: 600; }
    .panel-link:hover { text-decoration: underline; }
    .empty-msg { color: #94a3b8; margin: 0; font-size: 0.92rem; }
    .shelf-list, .posts-stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .mini-card {
      background: #111827;
      border: 1px solid #1f2937;
      border-radius: 8px;
      padding: 14px;
    }
    .mini-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    .badge {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 3px 8px;
      border-radius: 999px;
      background: rgba(245, 158, 11, 0.15);
      color: #fbbf24;
    }
    .year { font-size: 0.8rem; color: #64748b; }
    .mini-title { margin: 0 0 4px; font-size: 1rem; color: #f8fafc; }
    .mini-creator { margin: 0; font-size: 0.86rem; color: #94a3b8; }
    .post-text { margin: 0 0 8px; font-size: 0.9rem; color: #e2e8f0; line-height: 1.45; }
    .likes-meta { font-size: 0.78rem; color: #94a3b8; }
  `]
})
export class ProfileComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly chat = inject(ChatService);
  private readonly wall = inject(WallService);

  private readonly routeId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? this.auth.currentUser().handle)),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? this.auth.currentUser().handle }
  );

  protected readonly isCurrentUser = computed(() => {
    const id = this.routeId().toLowerCase();
    const active = this.auth.currentUser();
    return id === active.id.toLowerCase() || id === active.handle.toLowerCase();
  });

  protected readonly profile = computed<MemberProfileData>(() => {
    const id = this.routeId().toLowerCase();
    const active = this.auth.currentUser();

    if (id === active.id.toLowerCase() || id === active.handle.toLowerCase()) {
      return {
        id: active.id,
        name: active.name,
        handle: active.handle,
        roleLabel: active.roleLabel,
        bio: active.bio,
        featuredIds: this.catalog.shelfIds()
      };
    }

    const fromAuth = this.auth
      .users()
      .find((u) => u.id.toLowerCase() === id || u.handle.toLowerCase() === id);

    if (fromAuth) {
      return {
        id: fromAuth.id,
        name: fromAuth.name,
        handle: fromAuth.handle,
        roleLabel: fromAuth.roleLabel,
        bio: fromAuth.bio,
        featuredIds: ['game-hades', 'movie-dune-2']
      };
    }

    const fromChat = this.chat
      .members()
      .find((m) => m.id.toLowerCase() === id || m.handle.toLowerCase() === id);

    if (fromChat) {
      return {
        id: fromChat.id,
        name: fromChat.name,
        handle: fromChat.handle,
        roleLabel: fromChat.status,
        bio: `Membro da comunidade ElyMedia. Destaques: ${fromChat.favoriteMedia}.`,
        featuredIds: ['book-clean-code', 'game-zelda-botw']
      };
    }

    const cleanName =
      id
        .split('-')
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ') || 'Membro ElyMedia';

    return {
      id,
      name: cleanName,
      handle: id,
      roleLabel: 'Membro da Comunidade',
      bio: 'Perfil na comunidade ElyMedia acompanhando livros, jogos e filmes.',
      featuredIds: ['book-pragmatic-programmer']
    };
  });

  protected readonly initials = computed(() => {
    const parts = this.profile().name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'EM';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  });

  protected readonly shelfItems = computed<MediaItem[]>(() => {
    if (this.isCurrentUser()) {
      const savedSet = new Set(this.catalog.shelfIds());
      return this.catalog.items().filter((item) => savedSet.has(item.id));
    }

    const featuredSet = new Set(this.profile().featuredIds);
    return this.catalog.items().filter((item) => featuredSet.has(item.id));
  });

  protected readonly memberPosts = computed(() => {
    const p = this.profile();
    return this.wall
      .posts()
      .filter(
        (post) =>
          post.handle.toLowerCase() === p.handle.toLowerCase() ||
          (this.isCurrentUser() && post.handle === 'paulo-cesar')
      );
  });

  openChat(): void {
    const p = this.profile();
    const existingMember = this.chat
      .members()
      .find((m) => m.id.toLowerCase() === p.id.toLowerCase() || m.handle.toLowerCase() === p.handle.toLowerCase());

    if (existingMember) {
      this.chat.selectMember(existingMember.id);
    }

    void this.router.navigate(['/comunidade']);
  }

  getCategoryLabel(category: MediaCategory): string {
    switch (category) {
      case 'books':
        return 'Livro';
      case 'games':
        return 'Jogo';
      case 'movies':
        return 'Filme';
    }
  }
}

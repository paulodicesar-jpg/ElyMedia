import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService, MediaCategory, MediaItem } from '../../core/services/catalog.service';
import { ChatService } from '../../core/services/chat.service';

interface MemberProfileData {
  id: string;
  name: string;
  handle: string;
  roleLabel: string;
  bio: string;
  avatarUrl?: string;
  avatarZoom: number;
  featuredIds: string[];
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-card profile-page">
      <header class="profile-hero">
        <div class="avatar-circle" aria-hidden="true">
          @if ((editing() ? editAvatarUrl().trim() : profile().avatarUrl) && !avatarBroken()) {
            <img
              class="avatar-img"
              [src]="editing() ? editAvatarUrl().trim() : profile().avatarUrl"
              [alt]="'Foto de ' + profile().name"
              [style.transform]="'scale(' + (editing() ? editZoom() : profile().avatarZoom) + ')'"
              (load)="avatarBroken.set(false)"
              (error)="avatarBroken.set(true)"
            />
          } @else {
            <span>{{ initials() }}</span>
          }
        </div>

        <div class="profile-main">
          <div class="profile-top-row">
            <div>
              <h1>{{ profile().name }}</h1>
              <p class="handle">&#64;{{ profile().handle }} • {{ profile().roleLabel }}</p>
              </div>

            <div class="profile-actions">
              @if (isCurrentUser()) {
                <button type="button" class="btn-primary action-btn" (click)="toggleEdit()">
                  {{ editing() ? 'Cancelar edição' : 'Editar perfil' }}
                </button>
                <a class="btn-secondary action-btn" routerLink="/login">Trocar conta</a>
                <a class="btn-secondary action-btn" routerLink="/estante">Gerenciar estante</a>
              } @else {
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
            </div>
          </div>

          @if (isCurrentUser() && editing()) {
            <form class="edit-profile-card" (submit)="saveProfile($event)">
              <div class="edit-header">
                <h2>Editar perfil</h2>
                <button type="button" class="btn-ghost-sm" (click)="editing.set(false)">Fechar</button>
              </div>

              <div class="edit-grid">
                <div class="edit-col">
                  <div class="field">
                    <label for="edit-name">Nome de exibição</label>
                    <input
                      id="edit-name"
                      type="text"
                      maxlength="60"
                      [value]="editName()"
                      (input)="onEditName($event)"
                      placeholder="Seu nome"
                    />
                  </div>

                  <div class="field">
                    <label for="edit-bio">Descrição</label>
                    <textarea
                      id="edit-bio"
                      rows="3"
                      maxlength="240"
                      [value]="editBio()"
                      (input)="onEditBio($event)"
                      placeholder="Escreva uma bio curta..."
                    ></textarea>
                  </div>
                </div>

                <div class="edit-col">
                  <div class="field">
                    <label for="edit-avatar-url">URL da foto de perfil</label>
                    <input
                      id="edit-avatar-url"
                      type="text"
                      [value]="editAvatarUrl() && !editAvatarUrl()!.startsWith('data:') ? editAvatarUrl()! : ''"
                      (input)="onEditAvatarUrl($event)"
                      placeholder="https://... ou envie um arquivo"
                    />
                  </div>

                  <div class="field">
                    <label for="edit-avatar-file">Foto do computador</label>
                    <div class="file-actions">
                      <input
                        id="edit-avatar-file"
                        type="file"
                        accept="image/*"
                        (change)="onFileSelected($event)"
                      />
                      @if (editAvatarUrl()) {
                        <button type="button" class="btn-ghost-sm" (click)="clearAvatar()">
                          Remover foto
                        </button>
                      }
                    </div>
                  </div>
                </div>
              </div>

              @if (editAvatarUrl()) {
                <div class="zoom-box">
                  <div class="zoom-header">
                    <label for="edit-avatar-zoom">Enquadramento</label>
                    <span class="zoom-value">{{ editZoom().toFixed(1) }}x</span>
                  </div>
                  <div class="zoom-controls">
                    <button type="button" class="btn-zoom" (click)="adjustZoom(-0.1)" title="Desaproximar">-</button>
                    <input
                      id="edit-avatar-zoom"
                      type="range"
                      min="0.6"
                      max="2.5"
                      step="0.05"
                      [value]="editZoom()"
                      (input)="onZoomSlider($event)"
                    />
                    <button type="button" class="btn-zoom" (click)="adjustZoom(0.1)" title="Aproximar">+</button>
                    <button type="button" class="btn-ghost-sm" (click)="resetZoom()">1.0x</button>
                  </div>
                </div>
              }

              <div class="edit-actions">
                <button type="submit" class="btn-primary">Salvar alterações</button>
                <button type="button" class="btn-ghost" (click)="editing.set(false)">Cancelar</button>
              </div>
            </form>
          }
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
</div>
    </section>
  `,
  styles: [`.profile-hero{display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start;padding-bottom:24px;border-bottom:1px solid #1f2937}.avatar-circle{width:76px;height:76px;border-radius:50%;background:rgba(245, 158, 11, 0.16);border:2px solid #f59e0b;color:#fbbf24;display:flex;align-items:center;justify-content:center;font-size:1.5rem;font-weight:800;flex-shrink:0;overflow:hidden}.avatar-img{width:100%;height:100%;object-fit:cover;display:block;transform-origin:center center;transition:transform 0.12s ease-out}.profile-main{flex:1 1 420px}.profile-top-row{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:14px}h1{margin:0 0 4px;font-size:1.75rem}.handle{margin:0;color:#94a3b8;font-size:0.9rem}.id-badge-row{display:inline-flex;align-items:center;gap:8px;margin-top:8px;padding:4px 10px;border-radius:8px;background:rgba(15,23,42,.85);border:1px solid rgba(245,158,11,.35);font-size:0.82rem}.id-badge-label{color:#94a3b8}.id-badge-code{color:#fbbf24;font-weight:700;letter-spacing:0.04em}.id-copy-btn{background:#1e293b;color:#f8fafc;border:1px solid #334155;border-radius:6px;padding:2px 8px;font-size:0.76rem;cursor:pointer}.id-copy-btn:hover{border-color:#f59e0b;color:#fbbf24}.profile-actions{display:flex;flex-wrap:wrap;gap:10px}.action-btn{margin-top:0;cursor:pointer;border:none}.bio{margin:14px 0;color:#e2e8f0;line-height:1.55;max-width:72ch}.stats-row{display:flex;flex-wrap:wrap;gap:12px;margin-top:12px}.stat-pill{display:flex;align-items:baseline;gap:6px;background:#0f172a;border:1px solid #1e293b;border-radius:8px;padding:8px 14px;font-size:0.88rem;color:#cbd5e1}.stat-pill strong{color:#fbbf24;font-size:1rem}.edit-profile-card{display:flex;flex-direction:column;gap:14px;padding:18px;border-radius:14px;background:rgba(15,23,42,.72);border:1px solid rgba(148,163,184,.14)}.edit-header{display:flex;align-items:center;justify-content:space-between;gap:12px}.edit-header h2{margin:0;font-size:1.05rem}.edit-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}.edit-col{display:flex;flex-direction:column;gap:12px}.file-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.zoom-box{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:10px;background:rgba(15,23,42,.55);border:1px solid rgba(148,163,184,.12)}.zoom-header{display:flex;align-items:center;justify-content:space-between;gap:8px}.zoom-value{font-size:.82rem;font-weight:700;color:#fbbf24}.zoom-controls{display:flex;align-items:center;gap:8px}.zoom-controls input[type="range"]{flex:1}.btn-ghost-sm{background:#1e293b;color:#fca5a5;border:1px solid #475569;border-radius:6px;padding:6px 10px;font-size:0.8rem;cursor:pointer}.edit-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:4px}.danger-zone{margin-top:8px;padding-top:14px;border-top:1px solid #1e293b;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}.danger-copy{display:flex;flex-direction:column;gap:2px;font-size:0.82rem;color:#94a3b8}.danger-copy strong{color:#fca5a5;font-size:0.9rem}.danger-confirm-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.danger-warn{font-size:0.82rem;color:#fca5a5;font-weight:600}.btn-danger{background:rgba(239, 68, 68, 0.16);color:#fca5a5;border:1px solid rgba(239, 68, 68, 0.55);border-radius:8px;padding:9px 14px;font-size:0.86rem;font-weight:700;cursor:pointer}.btn-danger:hover{background:rgba(239, 68, 68, 0.28);color:#ffffff}.edit-err{margin:0;color:#fca5a5;font-size:0.85rem}.edit-ok{margin:0;color:#fbbf24;font-size:0.85rem}.profile-sections{display:grid;grid-template-columns:repeat(auto-fit, minmax(300px, 1fr));gap:20px;margin-top:24px}.panel{background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:18px}.panel-header{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px}h2{margin:0;font-size:1.15rem}.panel-link{color:#fbbf24;text-decoration:none;font-size:0.86rem;font-weight:600}.panel-link:hover{text-decoration:underline}.empty-msg{color:#94a3b8;margin:0;font-size:0.92rem}.shelf-list, .posts-stack{display:flex;flex-direction:column;gap:12px}.mini-card{background:#111827;border:1px solid #1f2937;border-radius:8px;padding:14px}.mini-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.badge{font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;padding:3px 8px;border-radius:999px;background:rgba(245, 158, 11, 0.15);color:#fbbf24}.year{font-size:0.8rem;color:#64748b}.mini-title{margin:0 0 4px;font-size:1rem;color:#f8fafc}.mini-creator{margin:0;font-size:0.86rem;color:#94a3b8}.post-text{margin:0 0 8px;font-size:0.9rem;color:#e2e8f0;line-height:1.45}.likes-meta{font-size:0.78rem;color:#94a3b8}

:host .edit-profile-card{display:flex;flex-direction:column;gap:14px;padding:18px;border-radius:14px;background:rgba(15,23,42,.78);border:1px solid rgba(148,163,184,.16);color:#e2e8f0}
:host .edit-header{display:flex;align-items:center;justify-content:space-between;gap:12px}
:host .edit-header h2{margin:0;font-size:1.05rem;color:#f8fafc}
:host .edit-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
:host .edit-col{display:flex;flex-direction:column;gap:12px}
:host .field{display:flex;flex-direction:column;gap:6px}
:host .field label{font-size:.82rem;color:#cbd5e1;font-weight:600}
:host .edit-profile-card input[type="text"],
:host .edit-profile-card textarea{
  width:100%;
  box-sizing:border-box;
  padding:10px 12px;
  border-radius:10px;
  border:1px solid rgba(148,163,184,.24);
  background:#090f1d;
  color:#f8fafc;
  font:inherit;
  line-height:1.4;
  outline:none;
  transition:border-color .18s ease,background-color .18s ease;
}
:host .edit-profile-card input[type="text"]::placeholder,
:host .edit-profile-card textarea::placeholder{
  color:#64748b;
}
:host .edit-profile-card input[type="text"]:focus,
:host .edit-profile-card textarea:focus{
  border-color:#f59e0b;
  background:#0b1324;
}
:host .edit-profile-card textarea{
  min-height:84px;
  resize:vertical;
}
:host .file-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
:host .edit-profile-card input[type="file"]{
  color:#cbd5e1;
  font-size:.82rem;
  max-width:100%;
}
:host .edit-profile-card input[type="file"]::file-selector-button{
  margin-right:10px;
  padding:7px 12px;
  border-radius:8px;
  border:1px solid rgba(148,163,184,.25);
  background:#1e293b;
  color:#f8fafc;
  font:inherit;
  font-size:.8rem;
  cursor:pointer;
}
:host .edit-profile-card input[type="file"]::file-selector-button:hover{
  border-color:rgba(245,158,11,.6);
  background:#273549;
}
:host .zoom-box{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:10px;background:rgba(9,15,29,.65);border:1px solid rgba(148,163,184,.14)}
:host .zoom-header{display:flex;align-items:center;justify-content:space-between;gap:8px}
:host .zoom-value{font-size:.82rem;font-weight:700;color:#fbbf24}
:host .zoom-controls{display:flex;align-items:center;gap:8px}
:host .zoom-controls input[type="range"]{flex:1;accent-color:#f59e0b}
:host .edit-actions{display:flex;align-items:center;gap:10px;margin-top:4px}
:host .edit-actions button[type="button"]{
  padding:9px 14px;
  border-radius:10px;
  border:1px solid rgba(148,163,184,.24);
  background:#1e293b;
  color:#e2e8f0;
  font:inherit;
  cursor:pointer;
}
:host .edit-actions button[type="button"]:hover{
  border-color:rgba(148,163,184,.45);
  background:#273549;
}
:host .id-badge-row{display:inline-flex;align-items:center;gap:8px;margin-top:8px;padding:5px 10px;border-radius:8px;background:#0f172a;border:1px solid rgba(245,158,11,.45);font-size:0.84rem;color:#e2e8f0}
:host .id-badge-label{color:#94a3b8;font-weight:600}
:host .id-badge-code{color:#fbbf24;background:rgba(245,158,11,.12);padding:2px 6px;border-radius:5px;font-weight:800;letter-spacing:0.05em;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace}
:host .id-copy-btn{background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:3px 9px;font-size:0.78rem;font-weight:600;cursor:pointer}
:host .id-copy-btn:hover{border-color:#f59e0b;color:#fbbf24}
:host .stat-pill{display:inline-flex;align-items:baseline;gap:6px;background:#0f172a;border:1px solid #1e293b;border-radius:8px;padding:8px 14px;font-size:0.88rem;color:#cbd5e1}
:host .stat-pill strong{color:#fbbf24;font-size:1rem}
:host .stat-pill span{color:#cbd5e1}

`]
})
export class ProfileComponent {


  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly chat = inject(ChatService);
  protected readonly editing = signal(false);
  protected readonly confirmingDelete = signal(false);
  protected readonly avatarBroken = signal(false);
  protected readonly editName = signal('');
  protected readonly editBio = signal('');
  protected readonly editAvatarUrl = signal('');
  protected readonly editZoom = signal(1);
  protected readonly editError = signal<string | null>(null);
  protected readonly editSavedMessage = signal<string | null>(null);

  private readonly routeId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? this.auth.currentUser()?.handle ?? 'membro')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? this.auth.currentUser()?.handle ?? 'membro' }
  );

  protected readonly isCurrentUser = computed(() => {
    const id = this.routeId().toLowerCase();
    const active = this.auth.currentUser();
    if (!active) return false;
    return id === active.id.toLowerCase() || id === active.handle.toLowerCase();
  });

  protected readonly profile = computed<MemberProfileData>(() => {
    const id = this.routeId().toLowerCase();
    const active = this.auth.currentUser();

    if (active && (id === active.id.toLowerCase() || id === active.handle.toLowerCase())) {
      return {
        id: active.id,
        name: active.name,
        handle: active.handle,
        roleLabel: active.roleLabel,
        bio: active.bio,
        avatarUrl: active.avatarUrl,
        avatarZoom: active.avatarZoom ?? 1,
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
        avatarUrl: fromAuth.avatarUrl,
        avatarZoom: fromAuth.avatarZoom ?? 1,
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
        avatarZoom: 1,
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
      avatarZoom: 1,
      featuredIds: ['book-pragmatic-programmer']
    };
  });

  protected readonly initials = computed(() => {
    const parts = this.profile().name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'EM';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}

.edit-profile-card input[type="text"],
.edit-profile-card textarea{
  width:100%;
  box-sizing:border-box;
  padding:10px 12px;
  border-radius:10px;
  border:1px solid rgba(148,163,184,.22);
  background:rgba(2,6,23,.78);
  color:#f8fafc;
  font:inherit;
  outline:none;
}
.edit-profile-card input[type="text"]:focus,
.edit-profile-card textarea:focus{
  border-color:#f59e0b;
}
.edit-profile-card textarea{
  min-height:84px;
  resize:vertical;
}
.edit-profile-card input[type="file"]{
  color:#cbd5e1;
  font-size:.85rem;
}
.edit-profile-card input[type="file"]::file-selector-button{
  margin-right:10px;
  padding:7px 12px;
  border-radius:8px;
  border:1px solid rgba(148,163,184,.24);
  background:rgba(30,41,59,.9);
  color:#f8fafc;
  font:inherit;
  font-size:.82rem;
  cursor:pointer;
}
.edit-profile-card input[type="file"]::file-selector-button:hover{
  border-color:rgba(245,158,11,.55);
}
.edit-actions{
  display:flex;
  align-items:center;
  gap:10px;
  margin-top:4px;
}
.edit-actions .btn-ghost{
  padding:9px 14px;
  border-radius:10px;
  border:1px solid rgba(148,163,184,.22);
  background:rgba(30,41,59,.75);
  color:#e2e8f0;
  font:inherit;
  cursor:pointer;
}
.edit-actions .btn-ghost:hover{
  border-color:rgba(148,163,184,.45);
}
.field{
  display:flex;
  flex-direction:column;
  gap:6px;
}
.field label{
  font-size:.84rem;
  color:#cbd5e1;
  font-weight:600;
}
`.toUpperCase();
  });

  protected readonly shelfItems = computed<MediaItem[]>(() => {
    if (this.isCurrentUser()) {
      const savedSet = new Set(this.catalog.shelfIds());
      return this.catalog.items().filter((item) => savedSet.has(item.id));
    }

    const featuredSet = new Set(this.profile().featuredIds);
    return this.catalog.items().filter((item) => featuredSet.has(item.id));
  });
  toggleEdit(): void {
    const next = !this.editing();
    this.editError.set(null);
    this.editSavedMessage.set(null);
    this.confirmingDelete.set(false);

    if (next) {
      const current = this.profile();
      this.editName.set(current.name);
      this.editBio.set(current.bio);
      this.editAvatarUrl.set(current.avatarUrl ?? '');
      this.editZoom.set(current.avatarZoom ?? 1);
    }
    this.editing.set(next);
  }

  onEditName(event: Event): void {
    this.editName.set((event.target as HTMLInputElement).value);
  }

  onEditBio(event: Event): void {
    this.editBio.set((event.target as HTMLTextAreaElement).value);
  }

  onEditAvatarUrl(event: Event): void {
    this.avatarBroken.set(false);
    this.editAvatarUrl.set((event.target as HTMLInputElement).value);
  }

  private setZoomValue(next: number): void {
    const clamped = Math.min(2.5, Math.max(0.6, Number(next.toFixed(2))));
    this.editZoom.set(clamped);
  }

  onZoomSlider(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    if (!Number.isNaN(val)) {
      this.setZoomValue(val);
    }
  }

  adjustZoom(delta: number): void {
    this.setZoomValue(this.editZoom() + delta);
  }

  resetZoom(): void {
    this.editZoom.set(1);
  }

  clearAvatar(): void {
    this.avatarBroken.set(false);
    this.editAvatarUrl.set('');
    this.editZoom.set(1);
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.editError.set(null);
    if (!file.type.startsWith('image/')) {
      this.editError.set('Selecione um arquivo de imagem válido.');
      return;
    }
    if (file.size > 1_500_000) {
      this.editError.set('A imagem deve ter no máximo 1,5 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.avatarBroken.set(false);
        this.editAvatarUrl.set(reader.result);
        this.editZoom.set(1);
      }
    };
    reader.readAsDataURL(file);
  }

  saveProfile(event: Event): void {
    event.preventDefault();
    this.editError.set(null);
    this.editSavedMessage.set(null);

    const cleanName = this.editName().trim();
    if (!cleanName) {
      this.editError.set('Informe um nome de exibição.');
      return;
    }

    this.auth.updateProfile({
      name: cleanName,
      bio: this.editBio(),
      avatarUrl: this.editAvatarUrl().trim(),
      avatarZoom: this.editZoom()
    });
    this.avatarBroken.set(false);
    this.editSavedMessage.set('Perfil atualizado!');
    this.editing.set(false);

    const updatedHandle = this.auth.currentUser()?.handle;
    if (updatedHandle && updatedHandle !== this.routeId().toLowerCase()) {
      void this.router.navigate(['/perfil', updatedHandle]);
    }
  }

  deleteAccount(): void {
    this.auth.deleteCurrentAccount();
    this.editing.set(false);
    this.confirmingDelete.set(false);
    void this.router.navigate(['/login']);
  }
  getCategoryLabel(category: MediaCategory): string {
    switch (category) {
      case 'books':
        return 'Livro';
      case 'games':
        return 'Jogo';
      case 'movies':
        return 'Filme';
      case 'series':
        return 'Série';
    }
  }
}

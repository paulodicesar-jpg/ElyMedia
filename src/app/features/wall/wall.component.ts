import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MediaCategory } from '../../core/services/catalog.service';
import { WallService } from '../../core/services/wall.service';

@Component({
  selector: 'app-wall',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-card wall-page">
      <header class="wall-header">
        <div>
          <h1>Mural</h1>
          <p class="subtitle">Compartilhe notas, leituras, partidas e recomendações com a galera.</p>
        </div>
      </header>

      <form class="composer-card" (submit)="onSubmitPost($event)">
        <textarea
          class="composer-input"
          rows="3"
          [value]="draftText()"
          (input)="onDraftInput($event)"
          placeholder="Escreva uma atualização para o mural..."
          aria-label="Conteúdo da postagem"
        ></textarea>

        <div class="composer-footer">
          <div class="category-select-group">
            <label for="wall-category" class="sr-only">Categoria</label>
            <select
              id="wall-category"
              class="category-select"
              [value]="draftCategory()"
              (change)="onCategoryChange($event)"
            >
              <option value="books">Livros</option>
              <option value="games">Jogos</option>
              <option value="movies">Filmes</option>
            </select>
          </div>

          <button
            type="submit"
            class="btn-publish"
            [disabled]="!draftText().trim()"
          >
            Publicar no mural
          </button>
        </div>
      </form>

      <div class="feed-list">
        @for (post of wall.posts(); track post.id) {
          <article class="post-card">
            <div class="post-top">
              <div class="author-info">
                <a class="author-name" [routerLink]="['/perfil', post.handle]">{{ post.author }}</a>
                <span class="post-time">{{ post.createdAt }}</span>
              </div>

              <div class="post-top-right">
                <span class="badge">{{ getCategoryLabel(post.category) }}</span>
                @if (post.handle === 'paulo-cesar') {
                  <button
                    type="button"
                    class="btn-delete"
                    (click)="wall.deletePost(post.id)"
                    title="Excluir postagem"
                  >
                    Excluir
                  </button>
                }
              </div>
            </div>

            <p class="post-content">{{ post.content }}</p>

            <div class="post-actions">
              <button
                type="button"
                class="btn-like"
                [class.liked]="post.likedByMe"
                (click)="wall.toggleLike(post.id)"
              >
                {{ post.likedByMe ? 'Curtido ♥' : 'Curtir ♡' }} ({{ post.likes }})
              </button>
            </div>
          </article>
        }
      </div>
    </section>
  `,
  styles: [`
    h1 { margin: 0 0 6px; font-size: 1.75rem; }
    .subtitle { margin: 0 0 22px; color: #94a3b8; }
    .composer-card {
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 10px;
      padding: 16px;
      margin-bottom: 24px;
    }
    .composer-input {
      width: 100%;
      resize: vertical;
      min-height: 76px;
      padding: 12px 14px;
      border-radius: 8px;
      border: 1px solid #334155;
      background: #111827;
      color: #f8fafc;
      font-family: inherit;
      font-size: 0.95rem;
    }
    .composer-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 12px;
    }
    .category-select {
      padding: 9px 12px;
      border-radius: 8px;
      border: 1px solid #334155;
      background: #1e293b;
      color: #f8fafc;
      font-weight: 500;
    }
    .btn-publish {
      padding: 10px 18px;
      border-radius: 8px;
      border: none;
      background: #f59e0b;
      color: #0f172a;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-publish:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .feed-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .post-card {
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 10px;
      padding: 18px;
    }
    .post-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 10px;
    }
    .author-info {
      display: flex;
      align-items: baseline;
      gap: 10px;
    }
    .author-name {
      font-weight: 700;
      color: #f8fafc;
      text-decoration: none;
    }
    .author-name:hover { color: #fbbf24; }
    .post-time {
      font-size: 0.82rem;
      color: #64748b;
    }
    .post-top-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .badge {
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 4px 8px;
      border-radius: 999px;
      background: rgba(245, 158, 11, 0.15);
      color: #fbbf24;
    }
    .btn-delete {
      background: transparent;
      color: #94a3b8;
      border: 1px solid #334155;
      border-radius: 6px;
      padding: 4px 10px;
      font-size: 0.8rem;
      cursor: pointer;
    }
    .btn-delete:hover {
      color: #fca5a5;
      border-color: #7f1d1d;
      background: rgba(127, 29, 29, 0.25);
    }
    .post-content {
      margin: 0 0 14px;
      color: #e2e8f0;
      line-height: 1.5;
      white-space: pre-line;
    }
    .post-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .btn-like {
      padding: 7px 14px;
      border-radius: 8px;
      border: 1px solid #334155;
      background: #1e293b;
      color: #cbd5e1;
      font-weight: 600;
      font-size: 0.88rem;
      cursor: pointer;
    }
    .btn-like:hover { background: #334155; color: #ffffff; }
    .btn-like.liked {
      background: rgba(245, 158, 11, 0.18);
      border-color: #f59e0b;
      color: #fbbf24;
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
    }
  `]
})
export class WallComponent {
  protected readonly wall = inject(WallService);
  protected readonly draftText = signal('');
  protected readonly draftCategory = signal<MediaCategory>('books');

  onDraftInput(event: Event): void {
    const textarea = event.target as HTMLTextAreaElement;
    this.draftText.set(textarea.value);
  }

  onCategoryChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.draftCategory.set(select.value as MediaCategory);
  }

  onSubmitPost(event: Event): void {
    event.preventDefault();
    if (this.wall.addPost(this.draftText(), this.draftCategory())) {
      this.draftText.set('');
    }
  }

  getCategoryLabel(category: MediaCategory): string {
    switch (category) {
      case 'books': return 'Livro';
      case 'games': return 'Jogo';
      case 'movies': return 'Filme';
    }
  }
}

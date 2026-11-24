import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService, MediaCategory } from '../../core/services/catalog.service';

@Component({
  selector: 'app-shelf',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-card shelf-page">
      <header class="shelf-header">
        <div>
          <h1>Minha Estante</h1>
          <p class="subtitle">
            {{ savedItems().length }} {{ savedItems().length === 1 ? 'item salvo' : 'itens salvos' }} na sua coleção.
          </p>
        </div>
        <a class="btn-primary" routerLink="/explorar">Explorar mais itens</a>
      </header>

      <div class="tabs" role="tablist" aria-label="Filtrar estante por categoria">
        @for (tab of tabs; track tab.id) {
          <button
            type="button"
            role="tab"
            class="tab"
            [class.active]="filterCategory() === tab.id"
            (click)="filterCategory.set(tab.id)"
          >
            {{ tab.label }}
          </button>
        }
      </div>

      @if (filteredSavedItems().length === 0) {
        <div class="empty-state">
          <p>Nenhum item salvo neste filtro ainda.</p>
          <a class="btn-secondary" routerLink="/explorar">Ir para o catálogo</a>
        </div>
      } @else {
        <div class="results-grid">
          @for (item of filteredSavedItems(); track item.id) {
            <article class="media-card">
              <div class="media-meta">
                <span class="badge">{{ getCategoryLabel(item.category) }}</span>
                @if (item.year) {
                  <span class="year">{{ item.year }}</span>
                }
              </div>

              <h2 class="media-title">{{ item.title }}</h2>
              <p class="media-creator">{{ item.creator }}</p>

              @if (item.description) {
                <p class="media-description">{{ item.description }}</p>
              }

              <div class="card-actions">
                <button
                  type="button"
                  class="btn-remove"
                  (click)="catalog.toggleShelfItem(item.id)"
                >
                  Remover da estante
                </button>
              </div>
            </article>
          }
        </div>
      }
    </section>
  `,
  styles: [`
    .shelf-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    h1 { margin: 0 0 6px; font-size: 1.75rem; }
    .subtitle { margin: 0; color: #94a3b8; }
    .empty-state {
      padding: 28px;
      border-radius: 10px;
      background: #0f172a;
      border: 1px dashed #334155;
      color: #94a3b8;
    }
    .results-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 16px;
    }
    .media-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 10px;
      padding: 18px;
      gap: 10px;
    }
    .media-meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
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
    .year { font-size: 0.85rem; color: #94a3b8; }
    .media-title { margin: 0; font-size: 1.1rem; color: #f8fafc; }
    .media-creator { margin: 0; font-size: 0.92rem; color: #cbd5e1; }
    .media-description { margin: 0; font-size: 0.88rem; color: #94a3b8; line-height: 1.45; }
    .card-actions { margin-top: 8px; }
    .btn-remove {
      width: 100%;
      padding: 10px 16px;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
      background: #1e293b;
      color: #fca5a5;
      border: 1px solid #7f1d1d;
    }
    .btn-remove:hover { background: #7f1d1d; color: #ffffff; }
  `]
})
export class ShelfComponent {
  protected readonly catalog = inject(CatalogService);
  protected readonly filterCategory = signal<'all' | MediaCategory>('all');

  protected readonly tabs: { id: 'all' | MediaCategory; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'books', label: 'Livros' },
    { id: 'games', label: 'Jogos' },
    { id: 'movies', label: 'Filmes' }
  ];

  protected readonly savedItems = computed(() => {
    const ids = new Set(this.catalog.shelfIds());
    return this.catalog.items().filter((item) => ids.has(item.id));
  });

  protected readonly filteredSavedItems = computed(() => {
    const category = this.filterCategory();
    const list = this.savedItems();
    if (category === 'all') return list;
    return list.filter((item) => item.category === category);
  });

  getCategoryLabel(category: MediaCategory): string {
    switch (category) {
      case 'books': return 'Livro';
      case 'games': return 'Jogo';
      case 'movies': return 'Filme';
    }
  }
}

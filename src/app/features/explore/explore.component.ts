import { Component, inject } from '@angular/core';
import { CatalogService, MediaCategory } from '../../core/services/catalog.service';

@Component({
  selector: 'app-explore',
  standalone: true,
  template: `
    <section class="page-card explore-page">
      <header class="explore-header">
        <div>
          <h1>Explorar Catálogo</h1>
          <p class="subtitle">
            Busque títulos por categoria e adicione diretamente à sua estante.
          </p>
        </div>
      </header>

      <div class="tabs" role="tablist" aria-label="Categorias do catálogo">
        @for (tab of tabs; track tab.id) {
          <button
            type="button"
            role="tab"
            class="tab"
            [class.active]="catalog.activeCategory() === tab.id"
            (click)="selectCategory(tab.id)"
          >
            {{ tab.label }}
          </button>
        }
      </div>

      <form class="search-bar" (submit)="onSearchSubmit($event)">
        <input
          type="search"
          class="search-input"
          [value]="catalog.searchQuery()"
          (input)="onSearchInput($event)"
          [placeholder]="getPlaceholder()"
          aria-label="Buscar no catálogo"
        />
        <button type="submit" class="btn-search" [disabled]="catalog.loading()">
          {{ catalog.loading() ? 'Buscando...' : 'Buscar' }}
        </button>
        @if (catalog.searchQuery()) {
          <button type="button" class="btn-clear" (click)="clearSearch()">
            Limpar
          </button>
        }
      </form>

      @if (catalog.errorMessage()) {
        <p class="status-error">{{ catalog.errorMessage() }}</p>
      }

      @if (catalog.loading()) {
        <p class="status-info">Carregando resultados do catálogo...</p>
      } @else if (catalog.filteredItems().length === 0) {
        <div class="empty-state">
          <p>Nenhum item encontrado para o filtro atual.</p>
        </div>
      } @else {
        <div class="results-grid">
          @for (item of catalog.filteredItems(); track item.id) {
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
                  class="btn-save"
                  [class.saved]="catalog.isSaved(item.id)"
                  (click)="catalog.toggleShelfItem(item.id)"
                >
                  {{ catalog.isSaved(item.id) ? 'Na estante ✓' : 'Salvar na estante' }}
                </button>
              </div>
            </article>
          }
        </div>
      }
    </section>
  `,
  styles: [`
    .explore-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
    }
    h1 { margin: 0 0 6px; font-size: 1.75rem; }
    .subtitle { margin: 0; color: #94a3b8; }
    .search-bar { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 24px; }
    .search-input { flex: 1 1 320px; max-width: 540px; }
    .btn-search, .btn-clear, .btn-save {
      padding: 10px 16px;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
      border: 1px solid #334155;
    }
    .btn-search { background: #f59e0b; color: #0f172a; border-color: #f59e0b; }
    .btn-search:disabled { opacity: 0.65; cursor: not-allowed; }
    .btn-clear { background: #1e293b; color: #e2e8f0; }
    .status-info { color: #93c5fd; }
    .status-error { color: #fca5a5; }
    .empty-state {
      padding: 24px;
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
    .btn-save { width: 100%; background: #1e293b; color: #f8fafc; }
    .btn-save:hover { background: #334155; }
    .btn-save.saved { background: #16a34a; border-color: #16a34a; color: #ffffff; }
  `]
})
export class ExploreComponent {
  protected readonly catalog = inject(CatalogService);

  protected readonly tabs: { id: MediaCategory; label: string }[] = [
    { id: 'books', label: 'Livros' },
    { id: 'games', label: 'Jogos' },
    { id: 'movies', label: 'Filmes' }
  ];

  selectCategory(category: MediaCategory): void {
    this.catalog.setCategory(category);
  }

  onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.catalog.setSearchQuery(input.value);
  }

  async onSearchSubmit(event: Event): Promise<void> {
    event.preventDefault();
    await this.catalog.searchRemote();
  }

  clearSearch(): void {
    this.catalog.setSearchQuery('');
  }

  getCategoryLabel(category: MediaCategory): string {
    switch (category) {
      case 'books': return 'Livro';
      case 'games': return 'Jogo';
      case 'movies': return 'Filme';
    }
  }

  getPlaceholder(): string {
    switch (this.catalog.activeCategory()) {
      case 'books': return 'Buscar livros por título ou autor...';
      case 'games': return 'Filtrar jogos no catálogo...';
      case 'movies': return 'Filtrar filmes no catálogo...';
    }
  }
}

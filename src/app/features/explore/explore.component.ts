import { Component, OnDestroy, inject, signal } from '@angular/core';
import { CatalogService, MediaCategory } from '../../core/services/catalog.service';

@Component({
  selector: 'app-explore',
  standalone: true,
  template: `
    <section class="explore-shell">
      <header class="explore-header">
        <div>
          <h2>Explorar Catálogo</h2>
          <p>Digite o nome para buscar livros, filmes, séries ou jogos com capas reais e salvar na sua estante.</p>
        </div>
        <button type="button" class="btn-manual" (click)="showManualForm.set(!showManualForm())">
          {{ showManualForm() ? 'Fechar cadastro' : '+ Item manual' }}
        </button>
      </header>

      <div class="category-tabs" role="tablist" aria-label="Categorias de mídia">
        @for (tab of categories; track tab.id) {
          <button
            type="button"
            class="cat-btn"
            [class.active]="catalog.activeCategory() === tab.id"
            (click)="selectCategory(tab.id)"
          >
            {{ tab.label }}
          </button>
        }
      </div>

      <form class="search-row" (submit)="onSearchSubmit($event)">
        <input
          type="search"
          class="search-input"
          [placeholder]="placeholderForCategory(catalog.activeCategory())"
          [value]="catalog.searchQuery()"
          (input)="onSearchInput($event)"
        />
        <button type="submit" class="btn-search" [disabled]="catalog.loading()">
          {{ catalog.loading() ? 'Buscando...' : 'Buscar' }}
        </button>
      </form>

      @if (showManualForm()) {
        <div class="manual-card">
          <input type="text" placeholder="Título *" [value]="manualTitle()" (input)="manualTitle.set($any($event.target).value)" />
          <select [value]="manualCategory()" (change)="manualCategory.set($any($event.target).value)">
            <option value="movies">Filme</option>
            <option value="series">Série</option>
            <option value="books">Livro</option>
            <option value="games">Jogo</option>
          </select>
          <input type="text" placeholder="Ano (opcional)" [value]="manualYear()" (input)="manualYear.set($any($event.target).value)" />
          <input type="text" placeholder="Autor / Diretor / Est?dio" [value]="manualCreator()" (input)="manualCreator.set($any($event.target).value)" />
          <input type="url" placeholder="URL da capa (opcional)" [value]="manualCoverUrl()" (input)="manualCoverUrl.set($any($event.target).value)" />
          <button type="button" class="btn-save-manual" (click)="submitManualItem()">Salvar na estante</button>
        </div>
      }

      @if (catalog.errorMessage()) {
        <p class="status-err">{{ catalog.errorMessage() }}</p>
      }

      @if (catalog.loading() && catalog.filteredItems().length === 0) {
        <p class="status-info">Carregando resultados e capas...</p>
      } @else if (catalog.filteredItems().length === 0) {
        <div class="empty-box">
          <p>
            {{
              catalog.searchQuery().trim()
                ? 'Nenhum resultado encontrado para "' + catalog.searchQuery().trim() + '".'
                : 'Comece a digitar o nome de um livro, filme, série ou jogo acima.'
            }}
          </p>
          @if (!catalog.searchQuery().trim()) {
            <div class="quick-chips">
              <span class="chips-label">Sugestões rápidas:</span>
              @for (term of quickSuggestions; track term) {
                <button type="button" class="chip-btn" (click)="applySuggestion(term)">{{ term }}</button>
              }
            </div>
          }
        </div>
      } @else {
        <div class="media-grid">
          @for (item of catalog.filteredItems(); track item.id) {
            <article class="media-card">
              <div class="cover-box">
                @if (item.coverUrl && !isBroken(item.id)) {
                  <img
                    class="cover-img"
                    [src]="item.coverUrl"
                    [alt]="'Capa de ' + item.title"
                    loading="lazy"
                    (error)="markBroken(item.id)"
                  />
                } @else {
                  <div class="cover-fallback">
                    <span>{{ badgeForCategory(item.category) }}</span>
                  </div>
                }
              </div>

              <div class="card-body">
                <div class="card-meta">
                  @if (catalog.isSaved(item.id)) {
                    <span class="badge-in-shelf">✓ Na estante</span>
                  }
                  <span class="badge">{{ badgeForCategory(item.category) }}</span>
                  @if (item.year) {
                    <span class="year">{{ item.year }}</span>
                  }
                </div>

                <h3 class="card-title">{{ item.title }}</h3>
                <p class="card-creator">{{ item.creator }}</p>

                @if (item.description) {
                  <p class="card-desc">{{ item.description }}</p>
                }

                <button
                  type="button"
                  class="btn-save"
                  [class.saved]="catalog.isSaved(item.id)"
                  (click)="catalog.toggleShelfItem(item.id)"
                >
                  {{ catalog.isSaved(item.id) ? 'Salvo na estante' : 'Salvar na estante' }}
                </button>
              </div>
            </article>
          }
        </div>
      }
    </section>
  `,
  styles: [`
    .explore-shell {
      position: relative;
      background:
        radial-gradient(circle at 85% 0%, rgba(245, 158, 11, 0.07), transparent 40%),
        linear-gradient(180deg, rgba(12, 18, 32, 0.97) 0%, rgba(7, 11, 20, 0.99) 100%);
      border: 1px solid rgba(148, 163, 184, 0.14);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.04),
        0 24px 55px rgba(0, 0, 0, 0.72);
      border-radius: 16px;
      padding: 28px 24px;
      color: #f8fafc;
    }
    .explore-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 14px;
      flex-wrap: wrap;
      padding-bottom: 18px;
      margin-bottom: 18px;
      border-bottom: 1px solid rgba(148, 163, 184, 0.1);
    }
    .explore-header h2 {
      margin: 0 0 6px;
      font-size: 1.55rem;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #f8fafc;
      text-shadow: 0 2px 12px rgba(0, 0, 0, 0.6);
    }
    .explore-header p {
      margin: 0;
      color: #8b9bb4;
      font-size: 0.92rem;
      line-height: 1.45;
    }
    .category-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 16px;
    }
    .cat-btn {
      padding: 9px 16px;
      border-radius: 9px;
      border: 1px solid rgba(148, 163, 184, 0.16);
      background: linear-gradient(180deg, #121a2c 0%, #0b101d 100%);
      color: #cbd5e1;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
      font-weight: 700;
      font-size: 0.86rem;
      cursor: pointer;
      transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
    }
    .cat-btn:hover {
      background: linear-gradient(180deg, #18233b 0%, #0f1627 100%);
      border-color: rgba(251, 191, 36, 0.35);
      color: #ffffff;
      transform: translateY(-1px);
    }
    .cat-btn.active {
      background: linear-gradient(180deg, #fbbf24 0%, #f59e0b 100%);
      border-color: #fbbf24;
      color: #070b14;
      box-shadow: 0 6px 18px rgba(245, 158, 11, 0.25);
    }
    .search-row {
      display: flex;
      gap: 10px;
      margin-bottom: 22px;
    }
    .search-input {
      flex: 1;
      max-width: none;
      padding: 12px 15px;
      border-radius: 10px;
      border: 1px solid rgba(148, 163, 184, 0.18);
      background: #060913;
      color: #f8fafc;
      font-size: 0.92rem;
      box-shadow: inset 0 2px 7px rgba(0, 0, 0, 0.65);
      transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
    }
    .search-input::placeholder {
      color: #64748b;
    }
    .search-input:focus {
      outline: none;
      border-color: #f59e0b;
      background: #080d1a;
      box-shadow:
        inset 0 2px 7px rgba(0, 0, 0, 0.65),
        0 0 0 3px rgba(245, 158, 11, 0.16);
    }
    .btn-search {
      padding: 11px 22px;
      border-radius: 10px;
      border: 1px solid #fbbf24;
      background: linear-gradient(180deg, #fbbf24 0%, #f59e0b 100%);
      color: #070b14;
      font-weight: 800;
      font-size: 0.9rem;
      letter-spacing: 0.01em;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.35),
        0 6px 18px rgba(245, 158, 11, 0.24);
      cursor: pointer;
      transition: transform 0.15s ease, box-shadow 0.15s ease, filter 0.15s ease;
    }
    .btn-search:hover:not(:disabled) {
      transform: translateY(-1px);
      filter: brightness(1.04);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.4),
        0 10px 24px rgba(245, 158, 11, 0.34);
    }
    .btn-search:active:not(:disabled) {
      transform: translateY(0);
    }
    .btn-search:disabled {
      opacity: 0.5;
      cursor: not-allowed;
      box-shadow: none;
    }
    .status-info {
      color: #fbbf24;
      font-size: 0.9rem;
    }
    .status-err {
      color: #fca5a5;
      background: rgba(127, 29, 29, 0.24);
      border: 1px solid rgba(248, 113, 113, 0.28);
      border-radius: 10px;
      padding: 10px 14px;
      font-size: 0.9rem;
      margin-bottom: 14px;
    }
    .empty-box {
      padding: 32px 24px;
      border-radius: 12px;
      border: 1px dashed rgba(148, 163, 184, 0.2);
      background:
        radial-gradient(circle at 50% 0%, rgba(245, 158, 11, 0.05), transparent 65%),
        rgba(6, 9, 19, 0.72);
      box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.55);
      text-align: center;
      color: #94a3b8;
      font-size: 0.92rem;
    }
    .media-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 18px;
    }
    .media-card {
      background: linear-gradient(180deg, #0f172a 0%, #090e1a 100%);
      border: 1px solid rgba(148, 163, 184, 0.14);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.04),
        0 12px 28px rgba(0, 0, 0, 0.55);
      border-radius: 13px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
    }
    .media-card:hover {
      transform: translateY(-3px);
      border-color: rgba(251, 191, 36, 0.34);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.06),
        0 18px 36px rgba(0, 0, 0, 0.72);
    }
    .cover-box {
      width: 100%;
      aspect-ratio: 2 / 3;
      background: #050811;
      border-bottom: 1px solid rgba(148, 163, 184, 0.1);
      overflow: hidden;
    }
    .cover-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      transition: transform 0.25s ease;
    }
    .media-card:hover .cover-img {
      transform: scale(1.025);
    }
    .cover-fallback {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle at center, rgba(245, 158, 11, 0.12), transparent 70%), #060913;
      color: #f59e0b;
      font-weight: 800;
      font-size: 0.8rem;
      letter-spacing: 0.08em;
    }
    .card-body {
      padding: 14px;
      display: flex;
      flex-direction: column;
      flex: 1;
      gap: 6px;
    }
    .card-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 0.75rem;
    }
    .badge {
      background: rgba(245, 158, 11, 0.14);
      border: 1px solid rgba(251, 191, 36, 0.25);
      color: #fbbf24;
      padding: 2px 8px;
      border-radius: 999px;
      font-weight: 700;
      letter-spacing: 0.02em;
    }
    .year {
      color: #8b9bb4;
      font-weight: 600;
    }
    .card-title {
      margin: 2px 0 0;
      font-size: 1rem;
      font-weight: 700;
      color: #f8fafc;
      line-height: 1.25;
    }
    .card-creator {
      margin: 0;
      font-size: 0.82rem;
      color: #cbd5e1;
    }
    .card-desc {
      margin: 2px 0 6px;
      font-size: 0.78rem;
      color: #8b9bb4;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .btn-save {
      margin-top: auto;
      width: 100%;
      padding: 9px 12px;
      border-radius: 9px;
      border: 1px solid rgba(148, 163, 184, 0.18);
      background: linear-gradient(180deg, #141d33 0%, #0b111f 100%);
      color: #f8fafc;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
      font-weight: 700;
      font-size: 0.82rem;
      cursor: pointer;
      transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
    }
    .btn-save:hover {
      background: linear-gradient(180deg, #1b2742 0%, #0f172a 100%);
      border-color: rgba(251, 191, 36, 0.36);
      color: #ffffff;
    }
    .btn-save.saved {
      background: linear-gradient(180deg, #fbbf24 0%, #f59e0b 100%);
      border-color: #fbbf24;
      color: #070b14;
      box-shadow: 0 4px 14px rgba(245, 158, 11, 0.25);
    }
    .btn-manual {
      background: linear-gradient(180deg, rgba(245, 158, 11, 0.18) 0%, rgba(245, 158, 11, 0.08) 100%);
      border: 1px solid rgba(251, 191, 36, 0.38);
      color: #fde68a;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 6px 16px rgba(0, 0, 0, 0.45);
      border-radius: 10px;
      padding: 9px 15px;
      font-weight: 700;
      font-size: 0.85rem;
      cursor: pointer;
      transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .btn-manual:hover {
      transform: translateY(-1px);
      background: linear-gradient(180deg, rgba(245, 158, 11, 0.28) 0%, rgba(245, 158, 11, 0.14) 100%);
      border-color: rgba(251, 191, 36, 0.6);
      box-shadow: 0 10px 22px rgba(245, 158, 11, 0.16);
    }
    .manual-card {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 10px;
      padding: 14px;
      margin: 0 0 18px;
      border-radius: 12px;
      background: linear-gradient(180deg, rgba(10, 15, 28, 0.96) 0%, rgba(6, 9, 19, 0.98) 100%);
      border: 1px solid rgba(148, 163, 184, 0.16);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04), 0 14px 30px rgba(0, 0, 0, 0.55);
    }
    .manual-card input,
    .manual-card select {
      background: #050811;
      border: 1px solid rgba(148, 163, 184, 0.18);
      color: #f8fafc;
      border-radius: 8px;
      padding: 9px 11px;
      font-size: 0.88rem;
      box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.6);
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .manual-card input:focus,
    .manual-card select:focus {
      outline: none;
      border-color: #f59e0b;
      box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.6), 0 0 0 2px rgba(245, 158, 11, 0.15);
    }
    .btn-save-manual {
      background: linear-gradient(180deg, #fbbf24 0%, #f59e0b 100%);
      color: #070b14;
      border: 1px solid #fbbf24;
      border-radius: 8px;
      font-weight: 800;
      cursor: pointer;
      padding: 9px 14px;
      box-shadow: 0 4px 14px rgba(245, 158, 11, 0.24);
      transition: transform 0.15s ease, filter 0.15s ease;
    }
    .btn-save-manual:hover {
      transform: translateY(-1px);
      filter: brightness(1.04);
    }
    .quick-chips {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      align-items: center;
      gap: 8px;
      margin-top: 12px;
    }
    .chips-label {
      font-size: 0.8rem;
      color: #8b9bb4;
    }
    .chip-btn {
      background: linear-gradient(180deg, #11192c 0%, #0a0f1c 100%);
      border: 1px solid rgba(148, 163, 184, 0.16);
      color: #cbd5e1;
      border-radius: 999px;
      padding: 5px 13px;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }
    .chip-btn:hover {
      transform: translateY(-1px);
      background: linear-gradient(180deg, #18233b 0%, #0e1526 100%);
      border-color: rgba(251, 191, 36, 0.45);
      color: #fde68a;
    }
    .badge-in-shelf {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      background: rgba(16, 185, 129, 0.14);
      color: #6ee7b7;
      border: 1px solid rgba(52, 211, 153, 0.3);
    }
  `]
})
export class ExploreComponent implements OnDestroy {
  protected readonly catalog = inject(CatalogService);

  protected readonly categories: { id: MediaCategory; label: string }[] = [
    { id: 'books', label: 'Livros' },
    { id: 'movies', label: 'Filmes' },
    { id: 'series', label: 'Séries' },
    { id: 'games', label: 'Jogos' }
  ];

  private readonly brokenCovers = signal<Record<string, boolean>>({});
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  private scheduleLiveSearch(value: string): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    const trimmed = value.trim();
    if (trimmed.length < 2) return;

    this.debounceTimer = setTimeout(() => {
      void this.catalog.searchRemote(trimmed);
    }, 250);
  }

  selectCategory(category: MediaCategory): void {
    this.catalog.setCategory(category);
    if (this.catalog.searchQuery().trim().length >= 2) {
      void this.catalog.searchRemote();
    }
  }

  onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.catalog.setSearchQuery(val);
    this.scheduleLiveSearch(val);
  }

  onSearchSubmit(event: Event): void {
    event.preventDefault();
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    void this.catalog.searchRemote();
  }

  placeholderForCategory(category: MediaCategory): string {
    switch (category) {
      case 'books':
        return 'Digite o nome de um livro ou autor...';
      case 'movies':
        return 'Digite o nome de um filme...';
      case 'series':
        return 'Digite o nome de uma série...';
      case 'games':
        return 'Digite o nome de um jogo...';
    }
  }

  badgeForCategory(category: MediaCategory): string {
    switch (category) {
      case 'books':
        return 'LIVRO';
      case 'movies':
        return 'FILME';
      case 'series':
        return 'SÉRIE';
      case 'games':
        return 'JOGO';
    }
  }

  isBroken(id: string): boolean {
    return Boolean(this.brokenCovers()[id]);
  }

  markBroken(id: string): void {
    this.brokenCovers.update((curr) => ({ ...curr, [id]: true }));
  }

  ngOnDestroy(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
  }

  protected readonly quickSuggestions = ['Duna', 'The Last of Us', 'Breaking Bad', 'Interestelar', 'O Senhor dos Anéis'];
  protected readonly showManualForm = signal(false);
  protected readonly manualTitle = signal('');
  protected readonly manualCategory = signal<MediaCategory>('movies');
  protected readonly manualYear = signal('');
  protected readonly manualCreator = signal('');
  protected readonly manualCoverUrl = signal('');

  applySuggestion(term: string): void {
    this.catalog.searchQuery.set(term);
    this.onSearchSubmit({ preventDefault() {} } as Event);
  }

  submitManualItem(): void {
    if (!this.manualTitle().trim()) return;
    this.catalog.addManualItem({
      title: this.manualTitle(),
      category: this.manualCategory(),
      year: this.manualYear(),
      creator: this.manualCreator(),
      coverUrl: this.manualCoverUrl()
    });
    this.manualTitle.set('');
    this.manualYear.set('');
    this.manualCreator.set('');
    this.manualCoverUrl.set('');
    this.showManualForm.set(false);
  }
}
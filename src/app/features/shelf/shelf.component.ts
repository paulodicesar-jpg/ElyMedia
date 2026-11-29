import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService, MediaCategory, MediaItem } from '../../core/services/catalog.service';
import { UserMediaStatus } from '../../core/services/supabase.service';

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
        <div class="header-actions">
          <button type="button" class="btn-secondary" (click)="exportBackup()">Exportar JSON</button>
          <button type="button" class="btn-secondary" (click)="fileInput.click()">Importar JSON</button>
          <input #fileInput type="file" accept="application/json,.json" hidden (change)="onImportFile($event)" />
          <a class="btn-primary" routerLink="/explorar">Explorar mais itens</a>
        </div>
      </header>

      @if (backupMessage()) {
        <p class="backup-msg">{{ backupMessage() }}</p>
      }

      <div class="stats-bar">
        <div class="stat-pill"><strong>{{ shelfStats().total }}</strong><span>Total</span></div>
        <div class="stat-pill"><strong>{{ shelfStats().completed }}</strong><span>Concluídos</span></div>
        <div class="stat-pill"><strong>{{ shelfStats().inProgress }}</strong><span>Em andamento</span></div>
        <div class="stat-pill"><strong>★ {{ shelfStats().avgRating }}</strong><span>Média</span></div>
        <div class="stat-pill"><strong>{{ shelfStats().reviews }}</strong><span>Resenhas</span></div>
      </div>

      <div class="tabs" role="tablist" aria-label="Filtrar estante por categoria">
        @for (tab of tabs; track tab.id) {
          <button
            type="button"
            role="tab"
            class="tab-btn"
            [class.active]="filterCategory() === tab.id"
            (click)="filterCategory.set(tab.id)"
          >
            {{ tab.label }}
          </button>
        }
      </div>

      <div class="extra-filters">
        <select [value]="sortBy()" (change)="sortBy.set($any($event.target).value)">
          <option value="recent">Ordenar: Padrão</option>
          <option value="rating">Ordenar: Maior nota</option>
          <option value="title">Ordenar: Título (A–Z)</option>
        </select>

        <select [value]="minRating()" (change)="minRating.set(+$any($event.target).value)">
          <option value="0">Todas as notas</option>
          <option value="4">4+ estrelas</option>
          <option value="5">Só 5 estrelas</option>
        </select>

        <button type="button" class="filter-toggle" [class.active]="onlyWithReview()" (click)="onlyWithReview.set(!onlyWithReview())">
          Com resenha
        </button>

        <button type="button" class="filter-toggle" [class.active]="onlyFavorites()" (click)="onlyFavorites.set(!onlyFavorites())">
          ♥ Favoritos
        </button>
      </div>

      @if (filteredSavedItems().length === 0) {
        <div class="empty-state">
          <p>Nenhum item encontrado nesta categoria da sua estante.</p>
        </div>
      } @else {
        <div class="results-grid">
          @for (item of filteredSavedItems(); track item.id) {
            <article class="media-card">
              <div>
                <div class="media-meta">
                  <span class="badge">{{ getCategoryLabel(item.category) }}</span>
                  <span class="year">{{ item.year }}</span>
                  <button
                    type="button"
                    class="fav-btn"
                    [class.active]="item.isFavorite"
                    (click)="onToggleFavorite(item)"
                    title="Favoritar / Rever depois"
                  >
                    {{ item.isFavorite ? '♥' : '♡' }}
                  </button>
                </div>
                <h2 class="media-title">{{ item.title }}</h2>
                <p class="media-creator">{{ item.creator }}</p>
              </div>

              <div class="summary-row">
                <span class="status-pill">{{ getStatusLabel(item.status || 'backlog') }}</span>
                @if (item.userRating) {
                  <span class="rating-text">{{ formatStars(item.userRating) }} ({{ item.userRating }}/5)</span>
                }
              </div>

              @if (item.userReview && !isEditing(item.id)) {
                <p class="review-quote">"{{ item.userReview }}"</p>
              }

              @if (isEditing(item.id)) {
                <div class="field">
                  <label [for]="'status-' + item.id">Status</label>
                  <select
                    [id]="'status-' + item.id"
                    class="ctrl-select"
                    [value]="item.status || 'backlog'"
                    (change)="onStatusChange(item, $event)"
                  >
                    <option value="backlog">Quero ler / ver</option>
                    <option value="in_progress">Em andamento</option>
                    <option value="completed">Concluído</option>
                  </select>
                </div>

                <div class="field">
                  <span class="field-label">Avaliação</span>
                  <div class="stars-row">
                    @for (star of stars; track star) {
                      <button
                        type="button"
                        class="star-btn"
                        [class.active]="(item.userRating ?? 0) >= star"
                        (click)="onSetRating(item, star)">★</button>
                    }
                    @if (item.userRating) {
                      <button type="button" class="clear-star" (click)="onSetRating(item, null)">
                        Limpar
                      </button>
                    }
                  </div>
                </div>

                <div class="field">
                  <label [for]="'review-' + item.id">Anotação / resenha</label>
                  <textarea
                    [id]="'review-' + item.id"
                    class="ctrl-textarea"
                    rows="3"
                    [value]="getDraftReview(item)"
                    (input)="onReviewInput(item.id, $event)"
                  ></textarea>
                </div>
              }

              @if (feedbackByItem()[item.id]) {
                <p class="feedback-msg">{{ feedbackByItem()[item.id] }}</p>
              }

              <div class="card-actions">
                @if (!isEditing(item.id)) {
                  <button type="button" class="btn-edit" (click)="startEdit(item)">
                    Editar status / nota
                  </button>
                } @else {
                  <button type="button" class="btn-save-entry" (click)="onSaveEntry(item)">
                    Salvar alterações
                  </button>
                  <button type="button" class="btn-cancel-edit" (click)="cancelEdit(item.id)">
                    Cancelar
                  </button>
                }
                <button type="button" class="btn-remove" (click)="catalog.setShelfState(item.id, false)">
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
      padding-bottom: 18px;
      margin-bottom: 16px;
      border-bottom: 1px solid rgba(148, 163, 184, 0.1);
    }
    h1 {
      margin: 0 0 6px;
      font-size: 1.75rem;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #f8fafc;
      text-shadow: 0 2px 12px rgba(0, 0, 0, 0.6);
    }
    .subtitle {
      margin: 0;
      color: #8b9bb4;
      font-size: 0.92rem;
      line-height: 1.45;
    }
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin: 18px 0 14px;
    }
    .tab-btn {
      padding: 8px 16px;
      border-radius: 9px;
      border: 1px solid rgba(148, 163, 184, 0.16);
      background: linear-gradient(180deg, #121a2c 0%, #0b101d 100%);
      color: #cbd5e1;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
      font-weight: 700;
      font-size: 0.85rem;
      cursor: pointer;
      transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
    }
    .tab-btn:hover {
      background: linear-gradient(180deg, #18233b 0%, #0f1627 100%);
      border-color: rgba(251, 191, 36, 0.35);
      color: #ffffff;
      transform: translateY(-1px);
    }
    .tab-btn.active {
      background: linear-gradient(180deg, #fbbf24 0%, #f59e0b 100%);
      color: #070b14;
      border-color: #fbbf24;
      box-shadow: 0 6px 18px rgba(245, 158, 11, 0.25);
    }
    .empty-state {
      padding: 32px 24px;
      border-radius: 12px;
      background:
        radial-gradient(circle at 50% 0%, rgba(245, 158, 11, 0.05), transparent 65%),
        rgba(6, 9, 19, 0.72);
      border: 1px dashed rgba(148, 163, 184, 0.2);
      box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.55);
      color: #94a3b8;
      text-align: center;
      font-size: 0.92rem;
    }
    .results-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
      gap: 18px;
    }
    .media-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: linear-gradient(180deg, #0f172a 0%, #090e1a 100%);
      border: 1px solid rgba(148, 163, 184, 0.14);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.04),
        0 12px 28px rgba(0, 0, 0, 0.55);
      border-radius: 13px;
      padding: 18px;
      gap: 10px;
      transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
    }
    .media-card:hover {
      transform: translateY(-3px);
      border-color: rgba(251, 191, 36, 0.34);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.06),
        0 18px 36px rgba(0, 0, 0, 0.72);
    }
    .media-meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .badge {
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(245, 158, 11, 0.14);
      border: 1px solid rgba(251, 191, 36, 0.25);
      color: #fbbf24;
    }
    .year { font-size: 0.85rem; color: #8b9bb4; font-weight: 600; }
    .media-title { margin: 8px 0 4px; font-size: 1.08rem; font-weight: 700; color: #f8fafc; line-height: 1.25; }
    .media-creator { margin: 0; font-size: 0.88rem; color: #cbd5e1; }
    .summary-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .status-pill {
      font-size: 0.76rem;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 999px;
      background: linear-gradient(180deg, #131c31 0%, #0b1120 100%);
      color: #e2e8f0;
      border: 1px solid rgba(148, 163, 184, 0.18);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
    }
    .rating-text { font-size: 0.84rem; color: #fbbf24; font-weight: 700; }
    .review-quote {
      margin: 0;
      font-size: 0.86rem;
      color: #cbd5e1;
      font-style: italic;
      line-height: 1.45;
      padding: 8px 10px;
      border-left: 2px solid rgba(251, 191, 36, 0.35);
      background: rgba(6, 9, 19, 0.55);
      border-radius: 0 8px 8px 0;
    }
    .field { display: flex; flex-direction: column; gap: 5px; }
    .field label, .field-label { font-size: 0.8rem; font-weight: 600; color: #cbd5e1; }
    .ctrl-select, .ctrl-textarea {
      width: 100%;
      box-sizing: border-box;
      border-radius: 9px;
      border: 1px solid rgba(148, 163, 184, 0.18);
      background: #060913;
      color: #f8fafc;
      font-family: inherit;
      font-size: 0.88rem;
      padding: 9px 11px;
      box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.6);
      outline: none;
      transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
    }
    .ctrl-textarea { resize: vertical; }
    .ctrl-select:focus, .ctrl-textarea:focus {
      border-color: #f59e0b;
      background: #080d1a;
      box-shadow:
        inset 0 2px 6px rgba(0, 0, 0, 0.6),
        0 0 0 3px rgba(245, 158, 11, 0.15);
    }
    .stars-row { display: flex; align-items: center; gap: 4px; padding: 2px 0; }
    .star-btn {
      background: transparent;
      border: none;
      color: #64748b;
      font-size: 1.25rem;
      line-height: 1;
      padding: 0 2px;
      cursor: pointer;
      transition: transform 0.14s ease, color 0.14s ease, text-shadow 0.14s ease;
    }
    .star-btn:hover {
      color: #fde68a;
      transform: scale(1.14);
      text-shadow: 0 0 8px rgba(251, 191, 36, 0.35);
    }
    .star-btn.active {
      color: #fbbf24;
      text-shadow: 0 0 12px rgba(251, 191, 36, 0.55);
    }
    .star-btn.active:hover {
      color: #fde047;
      transform: scale(1.16);
      text-shadow: 0 0 16px rgba(253, 224, 71, 0.75);
    }
    .clear-star {
      margin-left: 6px;
      background: none;
      border: none;
      color: #8b9bb4;
      font-size: 0.78rem;
      cursor: pointer;
      text-decoration: underline;
      transition: color 0.14s ease;
    }
    .clear-star:hover {
      color: #f8fafc;
    }
    .feedback-msg { margin: 0; font-size: 0.8rem; color: #fbbf24; font-weight: 600; }
    .card-actions { display: flex; flex-direction: column; gap: 8px; margin-top: 6px; }
    .btn-edit, .btn-cancel-edit {
      width: 100%;
      padding: 9px 14px;
      border-radius: 9px;
      font-weight: 700;
      font-size: 0.85rem;
      cursor: pointer;
      background: linear-gradient(180deg, #141d33 0%, #0b111f 100%);
      color: #f8fafc;
      border: 1px solid rgba(148, 163, 184, 0.18);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
      transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }
    .btn-edit:hover, .btn-cancel-edit:hover {
      transform: translateY(-1px);
      border-color: rgba(251, 191, 36, 0.42);
      color: #fbbf24;
    }
    .btn-save-entry {
      width: 100%;
      padding: 9px 14px;
      border-radius: 9px;
      border: 1px solid #fbbf24;
      background: linear-gradient(180deg, #fbbf24 0%, #f59e0b 100%);
      color: #070b14;
      font-weight: 800;
      font-size: 0.88rem;
      box-shadow: 0 6px 16px rgba(245, 158, 11, 0.24);
      cursor: pointer;
      transition: transform 0.15s ease, filter 0.15s ease, box-shadow 0.15s ease;
    }
    .btn-save-entry:hover {
      transform: translateY(-1px);
      filter: brightness(1.04);
      box-shadow: 0 8px 20px rgba(245, 158, 11, 0.32);
    }
    .btn-remove {
      width: 100%;
      padding: 9px 14px;
      border-radius: 9px;
      font-weight: 700;
      font-size: 0.85rem;
      cursor: pointer;
      background: linear-gradient(180deg, rgba(127, 29, 29, 0.22) 0%, rgba(15, 23, 42, 0.9) 100%);
      color: #fca5a5;
      border: 1px solid rgba(248, 113, 113, 0.28);
      transition: transform 0.15s ease, background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }
    .btn-remove:hover {
      transform: translateY(-1px);
      background: linear-gradient(180deg, #991b1b 0%, #7f1d1d 100%);
      border-color: #f87171;
      color: #ffffff;
    }

    .stats-bar { display: flex; flex-wrap: wrap; gap: 10px; margin: 14px 0 16px; }
    .stat-pill {
      display: flex;
      align-items: baseline;
      gap: 6px;
      padding: 9px 14px;
      border-radius: 10px;
      background: linear-gradient(180deg, #10182c 0%, #080d19 100%);
      border: 1px solid rgba(148, 163, 184, 0.15);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04), 0 8px 20px rgba(0, 0, 0, 0.45);
    }
    .stat-pill strong { color: #fbbf24; font-size: 1rem; font-weight: 800; }
    .stat-pill span { color: #8b9bb4; font-size: .78rem; font-weight: 600; }
    .extra-filters { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 18px; align-items: center; }
    .extra-filters select, .filter-toggle {
      background: linear-gradient(180deg, #11192c 0%, #0a0f1c 100%);
      border: 1px solid rgba(148, 163, 184, 0.16);
      color: #cbd5e1;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
      border-radius: 9px;
      padding: 7px 12px;
      font-size: .82rem;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.14s ease, background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
    }
    .extra-filters select:hover, .filter-toggle:hover {
      border-color: rgba(251, 191, 36, 0.35);
      color: #f8fafc;
    }
    .extra-filters select:focus {
      outline: none;
      border-color: #f59e0b;
    }
    .filter-toggle.active {
      border-color: #fbbf24;
      color: #fde68a;
      background: linear-gradient(180deg, rgba(245, 158, 11, 0.22) 0%, rgba(245, 158, 11, 0.1) 100%);
      box-shadow: 0 4px 14px rgba(245, 158, 11, 0.16);
    }
    .fav-btn {
      margin-left: auto;
      background: transparent;
      border: none;
      color: #64748b;
      font-size: 1.2rem;
      line-height: 1;
      cursor: pointer;
      padding: 0 4px;
      transition: transform .14s ease, color .14s ease, text-shadow .14s ease;
    }
    .fav-btn.active { color: #f43f5e; text-shadow: 0 0 10px rgba(244,63,94,.45); }
    .fav-btn:hover { transform: scale(1.15); }

    .header-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .header-actions .btn-primary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-top: 0;
      padding: 9px 16px;
      line-height: 1.2;
      white-space: nowrap;
    }
    .btn-secondary {
      margin-top: 0;
      background: linear-gradient(180deg, #131c31 0%, #0b1120 100%);
      color: #e2e8f0;
      border: 1px solid rgba(148, 163, 184, 0.18);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04), 0 6px 16px rgba(0, 0, 0, 0.45);
      border-radius: 10px;
      padding: 9px 14px;
      font-weight: 700;
      cursor: pointer;
      font-size: 0.85rem;
      transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }
    .btn-secondary:hover {
      transform: translateY(-1px);
      background: linear-gradient(180deg, #19243d 0%, #0f172a 100%);
      border-color: rgba(251, 191, 36, 0.4);
      color: #ffffff;
    }
    .backup-msg {
      margin: 8px 0 14px;
      padding: 10px 14px;
      border-radius: 10px;
      background: linear-gradient(180deg, rgba(16, 185, 129, 0.18) 0%, rgba(6, 78, 59, 0.22) 100%);
      border: 1px solid rgba(52, 211, 153, 0.35);
      color: #a7f3d0;
      font-size: 0.88rem;
      font-weight: 600;
    }
  `]
})
export class ShelfComponent {
  protected readonly catalog = inject(CatalogService);

  protected readonly stars = [1, 2, 3, 4, 5];
  protected readonly filterCategory = signal<'all' | MediaCategory>('all');
  protected readonly editingIds = signal<Record<string, boolean>>({});
  protected readonly reviewDrafts = signal<Record<string, string>>({});
  protected readonly feedbackByItem = signal<Record<string, string>>({});

  protected readonly tabs: { id: 'all' | MediaCategory; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'books', label: 'Livros' },
    { id: 'games', label: 'Jogos' },
    { id: 'movies', label: 'Filmes' },
    { id: 'series', label: 'Séries' }
  ];

  protected readonly savedItems = computed(() => {
    const ids = new Set(this.catalog.shelfIds());
    return this.catalog.items().filter((item) => ids.has(item.id));
  });

  protected readonly sortBy = signal<'recent' | 'rating' | 'title'>('recent');
  protected readonly minRating = signal<number>(0);
  protected readonly onlyWithReview = signal<boolean>(false);
  protected readonly onlyFavorites = signal<boolean>(false);

  protected readonly shelfStats = computed(() => {
    const list = this.savedItems();
    const rated = list.filter((i) => (i.userRating ?? 0) > 0);
    const avg = rated.length
      ? (rated.reduce((acc, i) => acc + (i.userRating ?? 0), 0) / rated.length).toFixed(1)
      : '—';
    return {
      total: list.length,
      completed: list.filter((i) => i.status === 'completed').length,
      inProgress: list.filter((i) => i.status === 'in_progress').length,
      reviews: list.filter((i) => Boolean(i.userReview?.trim())).length,
      avgRating: avg
    };
  });

  protected readonly filteredSavedItems = computed(() => {
    const category = this.filterCategory();
    const minR = this.minRating();
    const withRev = this.onlyWithReview();
    const favOnly = this.onlyFavorites();
    const sort = this.sortBy();

    let list = this.savedItems();
    if (category !== 'all') list = list.filter((item) => item.category === category);
    if (minR > 0) list = list.filter((item) => (item.userRating ?? 0) >= minR);
    if (withRev) list = list.filter((item) => Boolean(item.userReview?.trim()));
    if (favOnly) list = list.filter((item) => Boolean(item.isFavorite));

    const sorted = [...list];
    if (sort === 'rating') sorted.sort((a, b) => (b.userRating ?? 0) - (a.userRating ?? 0));
    if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title));
    return sorted;
  });

  onToggleFavorite(item: MediaItem): void {
    this.catalog.toggleFavorite(item.id);
  }

  isEditing(itemId: string): boolean {
    return Boolean(this.editingIds()[itemId]);
  }

  startEdit(item: MediaItem): void {
    this.reviewDrafts.update((cur) => ({
      ...cur,
      [item.id]: cur[item.id] !== undefined ? cur[item.id] : item.userReview || ''
    }));
    this.editingIds.update((cur) => ({ ...cur, [item.id]: true }));
  }

  cancelEdit(itemId: string): void {
    this.editingIds.update((cur) => ({ ...cur, [itemId]: false }));
  }

  getDraftReview(item: MediaItem): string {
    const drafts = this.reviewDrafts();
    return drafts[item.id] !== undefined ? drafts[item.id] : item.userReview || '';
  }

  formatStars(rating: number): string {
    const safe = Math.max(0, Math.min(5, Math.round(rating)));
    return '\u2605'.repeat(safe) + '\u2606'.repeat(5 - safe);
  }

  onStatusChange(item: MediaItem, event: Event): void {
    const status = (event.target as HTMLSelectElement).value as UserMediaStatus;
    this.catalog.updateShelfEntry(item.id, { status });
  }

  onSetRating(item: MediaItem, rating: number | null): void {
    this.catalog.updateShelfEntry(item.id, { userRating: rating });
  }

  onReviewInput(itemId: string, event: Event): void {
    const val = (event.target as HTMLTextAreaElement).value;
    this.reviewDrafts.update((cur) => ({ ...cur, [itemId]: val }));
  }

  onSaveEntry(item: MediaItem): void {
    const review = this.getDraftReview(item).trim() || null;
    const updated = this.catalog.updateShelfEntry(item.id, {
      status: item.status || 'backlog',
      userRating: item.userRating ?? null,
      userReview: review
    });
    if (!updated) return;

    this.setItemFeedback(item.id, 'Salvo na sua estante.');
    this.editingIds.update((cur) => ({ ...cur, [item.id]: false }));
  }

  private setItemFeedback(itemId: string, msg: string): void {
    this.feedbackByItem.update((cur) => ({ ...cur, [itemId]: msg }));
  }

  private getStatusLabel(status: UserMediaStatus): string {
    switch (status) {
      case 'in_progress':
        return 'Em andamento';
      case 'completed':
        return 'Concluído';
      case 'backlog':
      default:
        return 'Quero ler / ver';
    }
  }

  getCategoryLabel(category: MediaCategory): string {
    switch (category) {
      case 'books': return 'Livro';
      case 'games': return 'Jogo';
      case 'movies': return 'Filme';
      case 'series': return 'Série';
    }
  }

  readonly backupMessage = signal<string | null>(null);

  exportBackup(): void {
    const json = this.catalog.exportShelfJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const date = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `elymedia-backup-${date}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.backupMessage.set('Backup exportado com sucesso!');
    setTimeout(() => this.backupMessage.set(null), 4000);
  }

  onImportFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      const res = this.catalog.importShelfJson(content);
      this.backupMessage.set(
        res.ok
          ? `${res.count} ${res.count === 1 ? 'item restaurado' : 'itens restaurados'} na sua estante!`
          : res.error || 'Erro ao importar backup.'
      );
      setTimeout(() => this.backupMessage.set(null), 5000);
    };
    reader.readAsText(file, 'utf-8');
    input.value = '';
  }
}

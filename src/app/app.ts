import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { CatalogService } from './core/services/catalog.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="app-shell">
      @if (auth.isAuthenticated()) {
        <nav class="navbar">
          <div class="nav-content">
            <a class="brand" routerLink="/explorar">ElyMedia</a>

            <div class="nav-links">
              
              <a routerLink="/explorar" routerLinkActive="active">Explorar</a>
              <a routerLink="/estante" routerLinkActive="active">Minha Estante ({{ shelfCount() }})</a>
              
            </div>

            <div class="user-menu">


              <a class="greeting" [routerLink]="['/perfil', auth.currentUser()?.handle || 'membro']">
                {{ greetingText() }}
              </a>
              <button type="button" class="btn-logout" (click)="logout()">Sair</button>
            </div>
          </div>
        </nav>
      }

      <main class="main-container">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [`
    .app-shell { min-height: 100vh; background: #0b1020; color: #f8fafc; }
    .navbar { background: #111827; border-bottom: 1px solid #1f2937; padding: 0 24px; }
    .nav-content {
      max-width: 1200px;
      margin: 0 auto;
      height: 64px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }
    .brand { font-size: 1.35rem; font-weight: 800; color: #f59e0b; text-decoration: none; }
    .nav-links { display: flex; align-items: center; gap: 18px; }
    .nav-links a {
      color: #cbd5e1;
      text-decoration: none;
      font-weight: 500;
      padding: 6px 8px;
      border-radius: 6px;
    }
    .nav-links a.active, .nav-links a:hover { color: #ffffff; background: #1e293b; }
    .user-menu { display: flex; align-items: center; gap: 12px; }
    .notif-wrapper { position: relative; }
    .btn-notif {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid #334155;
      padding: 6px 10px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.85rem;
    }
    .btn-notif:hover { border-color: #f59e0b; }
    .notif-badge {
      background: #f59e0b;
      color: #0f172a;
      font-weight: 800;
      font-size: 0.72rem;
      padding: 1px 6px;
      border-radius: 999px;
    }
    .notif-dropdown {
      position: absolute;
      right: 0;
      top: calc(100% + 8px);
      width: 320px;
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 10px;
      padding: 12px;
      z-index: 50;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
    }
    .notif-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-bottom: 8px;
      margin-bottom: 8px;
      border-bottom: 1px solid #1e293b;
      font-size: 0.85rem;
    }
    .btn-clear-notif {
      background: transparent;
      color: #94a3b8;
      border: none;
      font-size: 0.76rem;
      cursor: pointer;
      text-decoration: underline;
    }
    .notif-empty { margin: 0; color: #94a3b8; font-size: 0.84rem; }
    .notif-item {
      padding: 8px;
      border-radius: 8px;
      background: #111827;
      border: 1px solid #1f2937;
      margin-bottom: 8px;
    }
    .notif-item:last-child { margin-bottom: 0; }
    .notif-text { font-size: 0.84rem; color: #e2e8f0; margin-bottom: 6px; }
    .notif-actions { display: flex; gap: 6px; }
    .btn-mini-accept, .btn-mini-decline {
      border: none;
      border-radius: 6px;
      padding: 4px 9px;
      font-size: 0.78rem;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-mini-accept { background: #22c55e; color: #052e16; }
    .btn-mini-decline { background: #334155; color: #f8fafc; }
    .greeting { color: #e2e8f0; text-decoration: none; font-size: 0.9rem; }
    .greeting:hover { color: #fbbf24; }
    .btn-logout {
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid #334155;
      padding: 6px 12px;
      border-radius: 6px;
      cursor: pointer;
      text-decoration: none;
      font-size: 0.88rem;
    }
    .btn-logout:hover { background: #334155; }
    .main-container { max-width: 1200px; margin: 0 auto; padding: 32px 24px; }
  `]
})
export class App {
  private readonly router = inject(Router);
  private readonly catalog = inject(CatalogService);
  protected readonly auth = inject(AuthService);

  protected readonly notifOpen = signal(false);

  readonly shelfCount = this.catalog.shelfCount;
  readonly greetingText = computed(() => {
    const name = this.auth.currentUser()?.name;
    return name ? `Olá, ${name}` : '';
  });
  toggleNotifPanel(): void {
    this.notifOpen.update((v) => !v);
  }

  logout(): void {
    this.notifOpen.set(false);
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}

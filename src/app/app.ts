import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { CatalogService } from './core/services/catalog.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="app-shell">
      <nav class="navbar">
        <div class="nav-content">
          <a class="brand" routerLink="/explorar">ElyMedia</a>

          <div class="nav-links">
            <a routerLink="/mural" routerLinkActive="active">Mural</a>
            <a routerLink="/explorar" routerLinkActive="active">Explorar</a>
            <a routerLink="/estante" routerLinkActive="active">Minha Estante ({{ shelfCount() }})</a>
            <a routerLink="/comunidade" routerLinkActive="active">Comunidade</a>
          </div>

          <div class="user-menu">
            <a class="greeting" [routerLink]="['/perfil', auth.currentUser().handle]">
              {{ greetingText() }}
            </a>
            @if (auth.signedOut()) {
              <a class="btn-logout" routerLink="/login">Entrar</a>
            } @else {
              <button type="button" class="btn-logout" (click)="logout()">Sair</button>
            }
          </div>
        </div>
      </nav>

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

  readonly shelfCount = this.catalog.shelfCount;
  readonly greetingText = computed(() =>
    this.auth.signedOut() ? 'Visitante' : `Olá, ${this.auth.currentUser().name}`
  );

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}

import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  template: `
    <section class="page-card login-page">
      <header class="login-header">
        <h1>Entrar ou trocar usuário</h1>
        <p class="subtitle">
          Escolha um perfil rápido ou informe seu nome de exibição para alternar a sessão ativa.
        </p>
      </header>

      @if (auth.signedOut()) {
        <div class="session-banner">
          Você saiu da sessão atual. Selecione um perfil ou entre novamente para continuar.
        </div>
      }

      <div class="active-box">
        <span class="active-label">Usuário ativo agora:</span>
        <strong>{{ auth.currentUser().name }}</strong>
        <span class="active-handle">&#64;{{ auth.currentUser().handle }}</span>
      </div>

      <h2 class="section-title">Troca rápida de conta</h2>
      <div class="users-grid">
        @for (member of auth.users(); track member.id) {
          <article
            class="user-card"
            [class.selected]="!auth.signedOut() && auth.currentUser().id === member.id"
          >
            <div>
              <h3 class="user-name">{{ member.name }}</h3>
              <p class="user-role">{{ member.roleLabel }}</p>
              <p class="user-bio">{{ member.bio }}</p>
            </div>
            <button
              type="button"
              class="btn-switch"
              (click)="selectAndEnter(member.id)"
            >
              Usar este perfil
            </button>
          </article>
        }
      </div>

      <form class="login-form" (submit)="onSubmit($event)">
        <h2 class="section-title">Entrar com nome personalizado</h2>
        <div class="form-row">
          <div class="field">
            <label for="login-name" class="field-label">Nome de exibição</label>
            <input
              id="login-name"
              type="text"
              class="search-input"
              [value]="customName()"
              (input)="onNameInput($event)"
              placeholder="Ex.: Paulo Cesar"
            />
          </div>

          <div class="field">
            <label for="login-preset" class="field-label">Perfil base</label>
            <select
              id="login-preset"
              class="preset-select"
              [value]="selectedPresetId()"
              (change)="onPresetChange($event)"
            >
              @for (member of auth.users(); track member.id) {
                <option [value]="member.id">{{ member.name }} ({{ member.roleLabel }})</option>
              }
            </select>
          </div>
        </div>

        <button type="submit" class="btn-primary submit-btn">
          Entrar na ElyMedia
        </button>
      </form>
    </section>
  `,
  styles: [`
    h1 { margin: 0 0 6px; font-size: 1.75rem; }
    .subtitle { margin: 0 0 20px; color: #94a3b8; }
    .section-title { margin: 24px 0 12px; font-size: 1.15rem; color: #f8fafc; }
    .session-banner {
      background: rgba(245, 158, 11, 0.14);
      border: 1px solid #f59e0b;
      color: #fde68a;
      padding: 12px 16px;
      border-radius: 8px;
      margin-bottom: 18px;
      font-size: 0.92rem;
    }
    .active-box {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 10px;
      padding: 14px 16px;
    }
    .active-label { color: #94a3b8; font-size: 0.9rem; }
    .active-handle { color: #fbbf24; font-size: 0.9rem; }
    .users-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: 14px;
    }
    .user-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 14px;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 10px;
      padding: 16px;
    }
    .user-card.selected {
      border-color: #f59e0b;
    }
    .user-name { margin: 0 0 4px; font-size: 1.05rem; }
    .user-role { margin: 0 0 8px; font-size: 0.8rem; color: #fbbf24; font-weight: 600; }
    .user-bio { margin: 0; font-size: 0.86rem; color: #94a3b8; line-height: 1.45; }
    .btn-switch {
      width: 100%;
      padding: 9px 14px;
      border-radius: 8px;
      border: 1px solid #334155;
      background: #1e293b;
      color: #f8fafc;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-switch:hover {
      background: #f59e0b;
      border-color: #f59e0b;
      color: #0f172a;
    }
    .login-form {
      margin-top: 24px;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 10px;
      padding: 18px;
    }
    .form-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 14px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .field-label {
      font-size: 0.86rem;
      color: #cbd5e1;
      font-weight: 600;
    }
    .preset-select {
      padding: 11px 14px;
      border-radius: 8px;
      border: 1px solid #334155;
      background: #111827;
      color: #f8fafc;
    }
    .submit-btn {
      border: none;
      cursor: pointer;
    }
  `]
})
export class LoginComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly customName = signal(this.auth.currentUser().name);
  protected readonly selectedPresetId = signal(this.auth.currentUser().id);

  onNameInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.customName.set(input.value);
  }

  onPresetChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.selectedPresetId.set(select.value);
    const match = this.auth.users().find((u) => u.id === select.value);
    if (match) {
      this.customName.set(match.name);
    }
  }

  selectAndEnter(userId: string): void {
    this.auth.switchUser(userId);
    void this.router.navigate(['/explorar']);
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    this.auth.loginWithForm(this.customName(), this.selectedPresetId());
    void this.router.navigate(['/explorar']);
  }
}

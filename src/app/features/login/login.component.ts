import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { ChatService } from '../../core/services/chat.service';
import { EmailService, normalizeEmailForUniqueness } from '../../core/services/email.service';
import { SupabaseService } from '../../core/services/supabase.service';

const LOCAL_CREDS_KEY = 'elymedia.local.creds.v1';

function hashPassword(raw: string): string {
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function loadLocalCreds(): Record<string, { hash: string; name: string }> {
  try {
    const raw = localStorage.getItem(LOCAL_CREDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalCred(email: string, password: string, name: string): void {
  const key = normalizeEmailForUniqueness(email);
  if (!key) return;
  const creds = loadLocalCreds();
  creds[key] = { hash: hashPassword(password), name };
  try {
    localStorage.setItem(LOCAL_CREDS_KEY, JSON.stringify(creds));
  } catch {
    // Ignora erro de armazenamento
  }
}

function verifyLocalCred(email: string, password: string): { ok: boolean; name?: string; missing?: boolean } {
  const key = normalizeEmailForUniqueness(email);
  const creds = loadLocalCreds();
  const entry = creds[key];
  if (!entry) return { ok: false, missing: true };
  return { ok: entry.hash === hashPassword(password), name: entry.name };
}

function formatFriendlyNameFromEmail(email?: string | null): string {
  const localPart = (email || '').split('@')[0]?.trim() || '';
  if (!localPart) return 'Membro';
  const spaced = localPart.replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!spaced) return 'Membro';
  return spaced
    .split(' ')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1).toLowerCase() : ''))
    .filter(Boolean)
    .join(' ');
}

function readSavedProfileName(email?: string | null): string {
  const clean = (email || '').trim().toLowerCase();
  if (!clean) return '';
  try {
    const raw = localStorage.getItem('elymedia.profile.v1:email:' + clean);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    return typeof parsed?.name === 'string' ? parsed.name.trim() : '';
  } catch {
    return '';
  }
}

@Component({
  selector: 'app-login',
  standalone: true,
  template: `
    <section class="ely-login-full">
      <canvas #rainCanvas class="pixel-rain" aria-hidden="true"></canvas>

      <div class="login-inner">
        <div class="hero-side">
          <span class="hero-kicker">ELYMEDIA</span>
          <h1 class="hero-title">
            {{ mode() === 'login' ? 'Sua estante, suas notas, seu ritmo.' : 'Cria tua conta no ElyMedia.' }}
          </h1>
          <p class="hero-subtitle">
            Guarde o que você lê, joga, assiste ou maratona, registre notas e resenhas e mantenha tudo salvo com backup em JSON.
          </p>

          <div class="feature-pills">
            <span class="pill">Estante pessoal</span>
            <span class="pill">Notas & resenhas</span>
            <span class="pill">Mural pessoal</span>
          </div>

          <div class="media-stage" aria-hidden="true">
            <div class="stage-glow"></div>
            <div class="stage-panel left-panel">
              <span class="panel-tag">ESTANTE</span>
              <div class="panel-lines">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
            <div class="stage-core">
              <div class="core-visor">
                <span class="visor-dot"></span>
                <span class="visor-dot"></span>
              </div>
              <div class="core-base"></div>
            </div>
            <div class="stage-panel right-panel">
              <span class="panel-tag">MURAL</span>
              <div class="panel-bars">
                <span class="b1"></span>
                <span class="b2"></span>
                <span class="b3"></span>
              </div>
            </div>
          </div>
        </div>

        <div class="card-side">
          <div class="login-card">
            <h2 class="card-heading">
              {{ step() === 'token' ? 'VERIFICAR TOKEN' : mode() === 'login' ? 'ENTRAR' : 'CADASTRO' }}
            </h2>

            @if (step() === 'form') {
              @if (mode() === 'login') {
                <form class="ely-form" (submit)="onLoginSubmit($event)">
                  <div class="input-group">
                    <label for="login-email">E-mail</label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      autocomplete="email"
                      [value]="email()"
                      (input)="onEmailInput($event)"
                      placeholder="voce@email.com"
                    />
                  </div>

                  <div class="input-group">
                    <label for="login-password">Senha</label>
                    <div class="password-field-wrap"><input id="login-password" required autocomplete="current-password" [value]="password()" (input)="onPasswordInput($event)" placeholder="Sua senha" [type]="passwordVisible() ? 'text' : 'password'" /><button type="button" class="toggle-password-btn" (click)="togglePasswordVisibility()" [attr.aria-label]="passwordVisible() ? 'Ocultar senha' : 'Mostrar senha'" [attr.aria-pressed]="passwordVisible()">{{ passwordVisible() ? '🙈' : '👁️' }}</button></div>
                  </div>

                  <button type="submit" class="btn-amber-submit" [disabled]="busy()">
                    {{ busy() ? 'ENTRANDO...' : 'ENTRAR' }}
                  </button>

                  <div class="mode-switch">
                    <span>Novo por aqui?</span>
                    <button type="button" class="link-btn" [disabled]="busy()" (click)="switchMode('register')">
                      Criar cadastro
                    </button>
                  </div>

                  @if (errorMessage()) {
                    <p class="msg-err">{{ errorMessage() }}</p>
                  }
                </form>
              } @else {
                <form class="ely-form" (submit)="onRegisterSubmit($event)">
                  <div class="input-group">
                    <label for="reg-username">Nome de usuario</label>
                    <input
                      id="reg-username"
                      type="text"
                      required
                      autocomplete="username"
                      [value]="username()"
                      (input)="onUsernameInput($event)"
                      placeholder="Como quer ser chamado"
                    />
                  </div>

                  <div class="input-group">
                    <label for="reg-email">E-mail</label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      autocomplete="email"
                      [value]="email()"
                      (input)="onEmailInput($event)"
                      placeholder="voce@email.com"
                    />
                  </div>

                                    <div class="input-group">
                    <label for="reg-password">Senha</label>
                    <div class="password-field-wrap"><input id="reg-password" required autocomplete="new-password" [value]="password()" (input)="onPasswordInput($event)" placeholder="Escolha uma senha" [type]="passwordVisible() ? 'text' : 'password'" /><button type="button" class="toggle-password-btn" (click)="togglePasswordVisibility()" [attr.aria-label]="passwordVisible() ? 'Ocultar senha' : 'Mostrar senha'" [attr.aria-pressed]="passwordVisible()">{{ passwordVisible() ? '🙈' : '👁️' }}</button></div>
                    @if (password().length > 0) {
                      <div class="pwd-meter" [class]="'pwd-' + passwordStrength().level">
                        <div class="pwd-bar">
                          <span></span>
                        </div>
                        <span class="pwd-label">Senha {{ passwordStrength().label }}</span>
                      </div>
                    }
                  </div>

                  <button
                    type="submit"
                    class="btn-amber-submit"
                    [disabled]="busy() || emailService.sending()"
                  >
                    {{ busy() || emailService.sending() ? 'ENVIANDO TOKEN...' : 'CADASTRAR' }}
                  </button>

                  <div class="mode-switch">
                    <span>Ja tem conta?</span>
                    <button type="button" class="link-btn" [disabled]="busy()" (click)="switchMode('login')">
                      Fazer login
                    </button>
                  </div>

                  @if (errorMessage()) {
                    <p class="msg-err">{{ errorMessage() }}</p>
                  }
                </form>
              }
            } @else {
              <form class="ely-form" (submit)="onTokenSubmit($event)">
                <p class="token-notice">
                  Mandamos um codigo para <strong>{{ email().trim() }}</strong>.
                </p>

                <div class="input-group">
                  <label for="login-token">Codigo de verificacao</label>
                  <input
                    id="login-token"
                    type="text"
                    required
                    autocomplete="one-time-code"
                    [value]="token()"
                    (input)="onTokenInput($event)"
                    placeholder="Digite o codigo"
                  />
                </div>

                <button
                  type="submit"
                  class="btn-amber-submit"
                  [disabled]="busy() || emailService.verifying() || !token().trim()"
                >
                  {{ busy() || emailService.verifying() ? 'VALIDANDO...' : 'VALIDAR TOKEN' }}
                </button>

                <div class="token-actions">
                  <button
                    type="button"
                    class="link-btn"
                    [disabled]="busy() || emailService.sending()"
                    (click)="resendToken()"
                  >
                    {{ emailService.sending() ? 'Reenviando...' : 'Reenviar token' }}
                  </button>
                  <button type="button" class="link-btn" [disabled]="busy()" (click)="backToForm()">
                    Alterar dados
                  </button>
                </div>

                @if (message()) {
                  <p class="msg-ok">{{ message() }}</p>
                }
                @if (errorMessage()) {
                  <p class="msg-err">{{ errorMessage() }}</p>
                }
              </form>
            }
          </div>
        </div>
      </div>
    </section>
  `,
  styles: [`:host{display:block;width:100%;min-height:100vh;--bg:#05080f;--card:rgba(15,23,42,.92);--inp:#1e293b;--amb:#f59e0b;--bri:#fbbf24;--glow:rgba(245,158,11,.28);--bdr:#1e293b;--txt:#f8fafc;--mut:#94a3b8}.ely-login-full{position:fixed;inset:0;width:100vw;height:100vh;overflow-y:auto;background:radial-gradient(circle at 20% 20%,rgba(245,158,11,.07),transparent 45%),var(--bg);display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:32px 24px;z-index:20}.pixel-rain{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;opacity:.55}.login-inner{position:relative;z-index:1;width:100%;max-width:1120px;display:grid;grid-template-columns:1.15fr .85fr;align-items:center;gap:36px;color:var(--txt)}.hero-kicker{display:inline-block;font-size:.76rem;font-weight:800;letter-spacing:.14em;color:var(--amb);margin-bottom:10px}.hero-title{margin:0 0 12px;font-size:clamp(1.85rem,3.1vw,2.5rem);line-height:1.14;font-weight:800;color:var(--bri)}.hero-subtitle{margin:0 0 16px;max-width:480px;color:var(--mut);font-size:.95rem;line-height:1.5}.feature-pills{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:22px}.pill{font-size:.76rem;font-weight:600;color:#fde68a;background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.35);border-radius:999px;padding:4px 11px}.media-stage{position:relative;max-width:390px;height:185px;display:flex;align-items:flex-end;justify-content:center}.stage-glow{position:absolute;bottom:4px;width:230px;height:74px;background:radial-gradient(circle,rgba(245,158,11,.2),transparent 72%)}.stage-core{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;margin-bottom:12px}.core-visor{width:78px;height:38px;border-radius:12px;background:var(--card);border:2px solid var(--amb);box-shadow:0 0 18px var(--glow);display:flex;align-items:center;justify-content:center;gap:12px}.visor-dot{width:8px;height:8px;border-radius:50%;background:var(--bri)}.core-base{width:108px;height:8px;margin-top:10px;border-radius:999px;background:var(--inp);border:1px solid rgba(245,158,11,.45)}.stage-panel{position:relative;z-index:3;width:102px;height:104px;border:1px solid rgba(245,158,11,.6);border-radius:10px;background:rgba(15,23,42,.92);margin-bottom:24px;padding:9px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between}.panel-tag{font-size:.64rem;font-weight:800;letter-spacing:.08em;color:var(--amb)}.left-panel{transform:perspective(420px) rotateY(20deg);margin-right:-10px}.right-panel{transform:perspective(420px) rotateY(-20deg);margin-left:-10px}.panel-lines{display:flex;flex-direction:column;gap:6px}.panel-lines span{height:6px;border-radius:4px;background:rgba(251,191,36,.35)}.panel-lines span:last-child{width:65%}.panel-bars{display:flex;align-items:flex-end;gap:7px;height:52px}.panel-bars span{flex:1;border-radius:4px 4px 0 0;background:var(--amb)}.panel-bars .b1{height:55%;opacity:.6}.panel-bars .b2{height:100%}.panel-bars .b3{height:75%;opacity:.8}.card-side{display:flex;justify-content:center;width:100%}.login-card{width:100%;max-width:390px;background:var(--card);border:1px solid var(--bdr);border-radius:16px;padding:28px 26px;box-shadow:0 20px 45px rgba(0,0,0,.55);backdrop-filter:blur(6px)}.card-heading{margin:0 0 20px;text-align:center;font-size:1.35rem;font-weight:800;letter-spacing:.08em;color:var(--amb)}.ely-form,.input-group{display:flex;flex-direction:column}.ely-form{gap:13px}.input-group{gap:6px}.input-group label{font-size:.84rem;color:#cbd5e1;font-weight:600}.ely-form input{width:100%;box-sizing:border-box;padding:10px 13px;border-radius:8px;border:1px solid #334155;background:var(--inp);color:var(--txt);font-size:.92rem;outline:none}.ely-form input::placeholder{color:var(--mut)}.ely-form input:focus{border-color:var(--amb)}.token-notice{margin:0;padding:10px 12px;border-radius:8px;background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.45);color:#e2e8f0;font-size:.84rem;line-height:1.45}.btn-amber-submit{margin-top:6px;width:100%;padding:12px 16px;border-radius:8px;border:none;background:var(--amb);color:#090d16;font-size:.94rem;font-weight:800;letter-spacing:.06em;cursor:pointer;box-shadow:0 6px 22px var(--glow)}.btn-amber-submit:hover:not(:disabled){background:var(--bri)}.btn-amber-submit:disabled{opacity:.5;cursor:not-allowed}.mode-switch,.token-actions{display:flex;justify-content:center;align-items:center;gap:6px;font-size:.8rem;color:var(--mut)}.token-actions{justify-content:space-between}.link-btn{background:none;border:none;padding:0;font-size:.8rem;color:var(--amb);cursor:pointer;text-decoration:underline;font-weight:600}.token-actions .link-btn{color:var(--mut);font-weight:400}.link-btn:hover:not(:disabled){color:var(--bri)}.link-btn:disabled{opacity:.45;cursor:not-allowed}.msg-ok,.msg-err{margin:2px 0 0;font-size:.82rem}.pwd-meter{display:inline-flex;align-items:center;gap:8px;margin-top:4px;padding:4px 10px;border-radius:999px;font-size:.76rem;font-weight:700;letter-spacing:.03em;width:fit-content;border:1px solid #334155;background:rgba(15,23,42,.75);color:var(--mut);transition:all .2s ease}.pwd-meter::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor}.pwd-weak{color:#fca5a5;border-color:rgba(248,113,113,.38);background:rgba(127,29,29,.22)}.pwd-medium{color:#fde68a;border-color:rgba(245,158,11,.42);background:rgba(245,158,11,.12)}.pwd-strong{color:#6ee7b7;border-color:rgba(52,211,153,.45);background:rgba(16,185,129,.14)}.pwd-label{line-height:1}.msg-ok{color:var(--bri)}.msg-err{color:#fca5a5}@media(max-width:860px){.ely-login-full{padding:24px 16px;align-items:flex-start}.login-inner{grid-template-columns:1fr;gap:24px}.hero-side{display:flex;flex-direction:column;align-items:center;text-align:center}.feature-pills{justify-content:center}}
:host .password-field-wrap{position:relative;display:flex;align-items:center;width:100%}:host .password-field-wrap input{width:100%;padding-right:42px}:host .toggle-password-btn{position:absolute;right:8px;background:transparent;border:none;color:#cbd5e1;font-size:1rem;line-height:1;padding:4px 6px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:color .15s ease,background .15s ease}:host .toggle-password-btn:hover{color:#fbbf24;background:rgba(148,163,184,.12)}`]
})
export class LoginComponent implements AfterViewInit, OnDestroy {
  protected readonly passwordVisible = signal(false);

  togglePasswordVisibility(): void {
    this.passwordVisible.update((v) => !v);
  }
  @ViewChild('rainCanvas') private rainCanvas?: ElementRef<HTMLCanvasElement>;

  protected readonly auth = inject(AuthService);
  protected readonly emailService = inject(EmailService);
  private readonly supabase = inject(SupabaseService);
  private readonly catalog = inject(CatalogService);
  private readonly chat = inject(ChatService);
  private readonly router = inject(Router);

  protected readonly mode = signal<'login' | 'register'>('login');
  protected readonly step = signal<'form' | 'token'>('form');
  protected readonly username = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly token = signal('');

  protected readonly busy = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  private rafId: number | null = null;
  private drops: Array<{ x: number; y: number; speed: number; len: number; alpha: number }> = [];

  ngAfterViewInit(): void {
    this.startPixelRain();
  }

  ngOnDestroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private startPixelRain(): void {
    const canvas = this.rainCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const px = 4;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const count = Math.min(95, Math.max(36, Math.floor(canvas.width / 22)));
      this.drops = Array.from({ length: count }, () => ({
        x: Math.floor(Math.random() * (canvas.width / px)) * px,
        y: Math.random() * canvas.height,
        speed: 1.4 + Math.random() * 2.2,
        len: 2 + Math.floor(Math.random() * 4),
        alpha: 0.14 + Math.random() * 0.28
      }));
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const d of this.drops) {
        d.y += d.speed;
        if (d.y > canvas.height + d.len * px) {
          d.y = -d.len * px;
          d.x = Math.floor(Math.random() * Math.max(1, Math.floor(canvas.width / px))) * px;
        }
        const baseY = Math.floor(d.y / px) * px;
        for (let i = 0; i < d.len; i++) {
          const fade = d.alpha * (1 - i / (d.len + 0.5));
          ctx.fillStyle = i === 0 ? `rgba(251,191,36,${fade})` : `rgba(148,163,184,${fade * 0.75})`;
          ctx.fillRect(d.x, baseY - i * px, px, px);
        }
      }
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  switchMode(next: 'login' | 'register'): void {
    this.mode.set(next);
    this.step.set('form');
    this.token.set('');
    this.message.set(null);
    this.errorMessage.set(null);
  }

  onUsernameInput(event: Event): void {
    this.username.set((event.target as HTMLInputElement).value);
  }

  onEmailInput(event: Event): void {
    this.email.set((event.target as HTMLInputElement).value);
  }

  onPasswordInput(event: Event): void {
    this.password.set((event.target as HTMLInputElement).value);
  }

  onTokenInput(event: Event): void {
    this.token.set((event.target as HTMLInputElement).value);
  }

  private extractError(err: unknown, fallback: string): string {
    const apiErr = err as {
      error?: { error_description?: string; msg?: string; message?: string };
    };
    return (
      apiErr?.error?.error_description ||
      apiErr?.error?.msg ||
      apiErr?.error?.message ||
      (err instanceof Error ? err.message : fallback)
    );
  }

  async onLoginSubmit(event: Event): Promise<void> {
    event.preventDefault();
    const cleanEmail = this.email().trim();
    const cleanPass = this.password();
    if (!cleanEmail || !cleanPass) return;

    this.busy.set(true);
    this.errorMessage.set(null);
    this.message.set(null);

    try {
      const normalized = normalizeEmailForUniqueness(cleanEmail);
      const localCheck = verifyLocalCred(cleanEmail, cleanPass);

      if (this.supabase.isConfigured()) {
        try {
          const session = await this.supabase.signInWithPassword(cleanEmail, cleanPass);
          const userId = session.user.id;
          const resolvedName = readSavedProfileName(cleanEmail) || localCheck.name?.trim() || session.user.name?.trim() || formatFriendlyNameFromEmail(cleanEmail);

          saveLocalCred(cleanEmail, cleanPass, resolvedName);
          this.emailService.rememberEmail(cleanEmail);
          this.auth.setAuthenticatedUser({
            id: userId,
            email: cleanEmail,
            name: resolvedName,
            emailVerified: true
          });

          await this.syncAfterLogin();
          void this.router.navigate(['/explorar']);
          return;
        } catch {
          if (localCheck.missing) {
            this.errorMessage.set('Este e-mail nao esta cadastrado. Clique em "Criar cadastro".');
            return;
          }
          if (!localCheck.ok) {
            this.errorMessage.set('E-mail ou senha incorretos.');
            return;
          }
        }
      }

      if (localCheck.missing) {
        this.errorMessage.set('Este e-mail nao esta cadastrado. Clique em "Criar cadastro".');
        return;
      }

      if (!localCheck.ok) {
        this.errorMessage.set('E-mail ou senha incorretos.');
        return;
      }

      const userId = `user-${normalized.replace(/[^a-z0-9]+/g, '-')}`;
      const resolvedName = readSavedProfileName(cleanEmail) || localCheck.name?.trim() || formatFriendlyNameFromEmail(cleanEmail);

      this.emailService.rememberEmail(cleanEmail);
      this.auth.setAuthenticatedUser({
        id: userId,
        email: cleanEmail,
        name: resolvedName,
        emailVerified: true
      });

      await this.syncAfterLogin();
      void this.router.navigate(['/explorar']);
    } catch (err) {
      this.errorMessage.set(
        this.extractError(err, 'Nao foi possivel entrar. Verifique seu e-mail e senha.')
      );
    } finally {
      this.busy.set(false);
    }
  }

  async onRegisterSubmit(event: Event): Promise<void> {
    event.preventDefault();
    const cleanEmail = this.email().trim();
    const cleanUser = this.username().trim();
    const cleanPass = this.password();
    if (!cleanEmail || !cleanUser || !cleanPass) return;

    this.busy.set(true);
    this.errorMessage.set(null);
    this.message.set(null);

    try {
      const normalized = normalizeEmailForUniqueness(cleanEmail);
      const localCreds = loadLocalCreds();
      const duplicate = Boolean(localCreds[normalized]) || (await this.emailService.isEmailAlreadyUsed(cleanEmail));
      if (duplicate) {
        this.errorMessage.set('Este e-mail já está sendo usado.');
        return;
      }

      const res = await this.emailService.sendVerificationToken(cleanEmail, cleanUser);
      this.token.set('');
      this.step.set('token');
      this.message.set(res.message);
    } catch (err) {
      this.errorMessage.set(this.extractError(err, 'Nao foi possivel enviar o token para o e-mail.'));
    } finally {
      this.busy.set(false);
    }
  }

  async resendToken(): Promise<void> {
    const cleanEmail = this.email().trim();
    const cleanUser = this.username().trim();
    if (!cleanEmail) return;

    this.errorMessage.set(null);
    this.message.set(null);

    try {
      const res = await this.emailService.sendVerificationToken(cleanEmail, cleanUser);
      this.message.set(res.message);
    } catch (err) {
      this.errorMessage.set(this.extractError(err, 'Nao foi possivel reenviar o token.'));
    }
  }

  backToForm(): void {
    this.step.set('form');
    this.token.set('');
    this.message.set(null);
    this.errorMessage.set(null);
  }

  async onTokenSubmit(event: Event): Promise<void> {
    event.preventDefault();
    const cleanEmail = this.email().trim();
    const cleanUser = this.username().trim();
    const cleanPass = this.password();
    const cleanToken = this.token().trim();
    if (!cleanEmail || !cleanToken) return;

    this.busy.set(true);
    this.errorMessage.set(null);
    this.message.set(null);

    try {
      const verified = await this.emailService.verifyEmailToken(cleanEmail, cleanToken);
      if (!verified.valid) {
        this.errorMessage.set(verified.message || 'Token invalido.');
        return;
      }

      let userId =
        verified.userId ||
        `email-${cleanUser.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      let resolvedName = cleanUser || cleanEmail.split('@')[0] || 'Membro';

      if (this.supabase.isConfigured() && cleanPass) {
        try {
          const signUp = await this.supabase.signUpWithEmail(
            cleanEmail,
            cleanPass,
            resolvedName,
            window.location.origin
          );
          if (signUp.user?.id) {
            userId = signUp.user.id;
            resolvedName = cleanUser || signUp.user.name || resolvedName;
          }
        } catch {
          // Mantem conta verificada via token de e-mail
        }
      }

      if (cleanPass) {
        saveLocalCred(cleanEmail, cleanPass, resolvedName);
      }
      this.emailService.rememberEmail(cleanEmail);
      this.auth.setAuthenticatedUser({
        id: userId,
        email: cleanEmail,
        name: resolvedName,
        emailVerified: true
      });

      await this.syncAfterLogin();
      void this.router.navigate(['/explorar']);
    } catch (err) {
      this.errorMessage.set(this.extractError(err, 'Falha ao validar o token.'));
    } finally {
      this.busy.set(false);
    }
  }

  private async syncAfterLogin(): Promise<void> {
    if (!this.supabase.isConfigured()) return;
    try {
      await this.supabase.syncProfilesWithChat(true);
      await Promise.all([
        this.catalog.pullShelfFromSupabase(),
        this.chat.pullMessagesFromSupabase()
      ]);
    } catch {
      // Nao bloqueia o acesso caso alguma tabela ainda nao tenha dados
    }
  }

  readonly passwordStrength = computed<{ level: 'weak' | 'medium' | 'strong'; label: string }>(() => {
    const val = this.password();
    if (!val) return { level: 'weak', label: 'fraca' };

    let score = 0;
    if (val.length >= 6) score += 1;
    if (val.length >= 10) score += 1;
    if (/[a-z]/.test(val) && /[A-Z]/.test(val)) score += 1;
    if (/\d/.test(val)) score += 1;
    if (/[^A-Za-z0-9]/.test(val)) score += 1;

    if (score >= 4 && val.length >= 8) {
      return { level: 'strong', label: 'muito forte' };
    }
    if (score >= 2 && val.length >= 6) {
      return { level: 'medium', label: 'média' };
    }
    return { level: 'weak', label: 'fraca' };
  });
}

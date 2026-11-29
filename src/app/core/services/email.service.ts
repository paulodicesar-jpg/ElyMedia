import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SupabaseService } from './supabase.service';

export interface EmailProviderConfig {
  mode: 'auto' | 'webhook' | 'emailjs' | 'supabase';
  webhookUrl: string;
  webhookVerifyUrl: string;
  emailJsServiceId: string;
  emailJsTemplateId: string;
  emailJsPublicKey: string;
}

export interface EmailVerificationResult {
  sent: boolean;
  message: string;
  providerUsed: 'webhook' | 'emailjs' | 'supabase' | 'local-preview';
}

export interface EmailTokenValidationResult {
  valid: boolean;
  message: string;
  accessToken?: string;
  userId?: string;
}

const EMAIL_PROVIDER_KEY = 'elymedia.email.provider.v1';
const REGISTERED_EMAILS_KEY = 'elymedia.registered.emails.v1';

interface GlobalEmailWindow extends Window {
  __ELYMEDIA_EMAIL__?: Partial<EmailProviderConfig>;
}

export function normalizeEmailForUniqueness(email: string): string {
  const clean = email.trim().toLowerCase();
  const atIndex = clean.indexOf('@');
  if (atIndex === -1) return clean;

  let local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);

  const plusIndex = local.indexOf('+');
  if (plusIndex !== -1) {
    local = local.slice(0, plusIndex);
  }

  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    local = local.replace(/\./g, '');
  }

  return `${local}@${domain}`;
}

function extractHttpErrorText(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    if (typeof err.error === 'string' && err.error.trim()) {
      return `${err.error.trim()} (HTTP ${err.status})`;
    }
    const obj = err.error as { message?: string; error?: string } | null;
    if (obj?.message) return `${obj.message} (HTTP ${err.status})`;
    if (obj?.error) return `${obj.error} (HTTP ${err.status})`;
    return `${fallback} (HTTP ${err.status})`;
  }
  return err instanceof Error ? err.message : fallback;
}

function loadEmailProviderConfig(): EmailProviderConfig {
  const defaults: EmailProviderConfig = {
    mode: 'auto',
    webhookUrl: '',
    webhookVerifyUrl: '',
    emailJsServiceId: '',
    emailJsTemplateId: '',
    emailJsPublicKey: ''
  };

  try {
    const winCfg = (window as GlobalEmailWindow).__ELYMEDIA_EMAIL__;
    const raw = localStorage.getItem(EMAIL_PROVIDER_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<EmailProviderConfig>) : {};
    const merged = { ...defaults, ...parsed, ...winCfg };

    return {
      mode: merged.mode ?? 'auto',
      webhookUrl: (merged.webhookUrl ?? '').trim(),
      webhookVerifyUrl: (merged.webhookVerifyUrl ?? '').trim(),
      emailJsServiceId: (merged.emailJsServiceId ?? '').trim(),
      emailJsTemplateId: (merged.emailJsTemplateId ?? '').trim(),
      emailJsPublicKey: (merged.emailJsPublicKey ?? '').trim()
    };
  } catch {
    return defaults;
  }
}

function loadRegisteredEmails(): string[] {
  try {
    const raw = localStorage.getItem(REGISTERED_EMAILS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as unknown;
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

@Injectable({ providedIn: 'root' })
export class EmailService {
  private readonly http = inject(HttpClient);
  private readonly supabase = inject(SupabaseService);

  readonly config = signal<EmailProviderConfig>(loadEmailProviderConfig());
  readonly registeredEmails = signal<string[]>(loadRegisteredEmails());
  readonly lastTargetEmail = signal<string>('');
  readonly lastGeneratedCode = signal<string>('');
  readonly sending = signal<boolean>(false);
  readonly verifying = signal<boolean>(false);

  readonly hasRealProvider = computed(() => {
    const cfg = this.config();
    const hasWebhook = Boolean(cfg.webhookUrl);
    const hasEmailJs = Boolean(
      cfg.emailJsServiceId && cfg.emailJsTemplateId && cfg.emailJsPublicKey
    );
    const hasSupabase = this.supabase.isConfigured();

    if (cfg.mode === 'webhook') return hasWebhook;
    if (cfg.mode === 'emailjs') return hasEmailJs;
    if (cfg.mode === 'supabase') return hasSupabase;
    return hasWebhook || hasEmailJs || hasSupabase;
  });

  saveProviderConfig(next: EmailProviderConfig): void {
    const normalized: EmailProviderConfig = {
      mode: next.mode,
      webhookUrl: next.webhookUrl.trim(),
      webhookVerifyUrl: next.webhookVerifyUrl.trim(),
      emailJsServiceId: next.emailJsServiceId.trim(),
      emailJsTemplateId: next.emailJsTemplateId.trim(),
      emailJsPublicKey: next.emailJsPublicKey.trim()
    };
    this.config.set(normalized);
    try {
      localStorage.setItem(EMAIL_PROVIDER_KEY, JSON.stringify(normalized));
    } catch {
      // Ignora erro de armazenamento
    }
  }

  async isEmailAlreadyUsed(email: string, excludeCurrentEmail?: string): Promise<boolean> {
    const targetNorm = normalizeEmailForUniqueness(email);
    if (!targetNorm) return false;

    const excludeNorm = excludeCurrentEmail
      ? normalizeEmailForUniqueness(excludeCurrentEmail)
      : '';

    for (const known of this.registeredEmails()) {
      const knownNorm = normalizeEmailForUniqueness(known);
      if (knownNorm && knownNorm !== excludeNorm && knownNorm === targetNorm) {
        return true;
      }
    }

    if (this.supabase.isConfigured()) {
      try {
        const profiles = await this.supabase.fetchProfiles();
        for (const p of profiles) {
          if (!p.email) continue;
          const pNorm = normalizeEmailForUniqueness(p.email);
          if (pNorm && pNorm !== excludeNorm && pNorm === targetNorm) {
            this.rememberEmail(p.email);
            return true;
          }
        }
      } catch {
        // Caso a consulta falhe, segue com a lista local conhecida
      }
    }

    return false;
  }

  rememberEmail(email: string): void {
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    const norm = normalizeEmailForUniqueness(clean);
    const current = this.registeredEmails();
    if (current.some((item) => normalizeEmailForUniqueness(item) === norm)) return;

    const updated = [...current, clean];
    this.registeredEmails.set(updated);
    try {
      localStorage.setItem(REGISTERED_EMAILS_KEY, JSON.stringify(updated));
    } catch {
      // Ignora erro de armazenamento
    }
  }

  forgetEmail(email: string): void {
    const clean = email.trim().toLowerCase();
    const targetNorm = normalizeEmailForUniqueness(clean);

    const updated = this.registeredEmails().filter((item) => {
      const itemClean = item.trim().toLowerCase();
      if (clean && itemClean === clean) return false;
      if (targetNorm && normalizeEmailForUniqueness(item) === targetNorm) return false;
      return true;
    });

    this.registeredEmails.set(updated);
    if (
      this.lastTargetEmail().trim().toLowerCase() === clean ||
      (targetNorm && normalizeEmailForUniqueness(this.lastTargetEmail()) === targetNorm)
    ) {
      this.lastTargetEmail.set('');
      this.lastGeneratedCode.set('');
    }

    try {
      if (updated.length > 0) {
        localStorage.setItem(REGISTERED_EMAILS_KEY, JSON.stringify(updated));
      } else {
        localStorage.removeItem(REGISTERED_EMAILS_KEY);
      }
    } catch {
      // Ignora erro de armazenamento
    }
  }

  private createSixDigitToken(): string {
    const array = new Uint32Array(1);
    crypto.getRandomValues(array);
    return String(100000 + (array[0] % 900000));
  }

  async sendVerificationToken(
    email: string,
    username: string
  ): Promise<EmailVerificationResult> {
    const cleanEmail = email.trim();
    const cleanUsername = username.trim();
    this.lastTargetEmail.set(cleanEmail);
    this.sending.set(true);

    const code = this.createSixDigitToken();
    this.lastGeneratedCode.set(code);

    const cfg = this.config();
    const sb = this.supabase.config();

    try {
      const useWebhook =
        Boolean(cfg.webhookUrl) && (cfg.mode === 'webhook' || cfg.mode === 'auto');
      if (useWebhook) {
        await firstValueFrom(
          this.http.post(
            cfg.webhookUrl,
            {
              email: cleanEmail,
              username: cleanUsername,
              token: code,
              app: 'ElyMedia'
            },
            {
              headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
              responseType: 'text'
            }
          )
        );
        return {
          sent: true,
          message: `Token enviado para ${cleanEmail}. Verifique sua caixa de entrada ou spam.`,
          providerUsed: 'webhook'
        };
      }

      const useEmailJs =
        Boolean(cfg.emailJsServiceId && cfg.emailJsTemplateId && cfg.emailJsPublicKey) &&
        (cfg.mode === 'emailjs' || cfg.mode === 'auto');
      if (useEmailJs) {
        await firstValueFrom(
          this.http.post(
            'https://api.emailjs.com/api/v1.0/email/send',
            {
              service_id: cfg.emailJsServiceId,
              template_id: cfg.emailJsTemplateId,
              user_id: cfg.emailJsPublicKey,
              template_params: {
                to_email: cleanEmail,
                email: cleanEmail,
                to: cleanEmail,
                user_email: cleanEmail,
                to_name: cleanUsername,
                from_name: 'ElyMedia',
                username: cleanUsername,
                user_name: cleanUsername,
                name: cleanUsername,
                passcode: code,
                token: code,
                otp_code: code,
                code
              }
            },
            {
              headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
              responseType: 'text'
            }
          )
        );
        return {
          sent: true,
          message: `Token enviado para ${cleanEmail}. Verifique sua caixa de entrada ou spam.`,
          providerUsed: 'emailjs'
        };
      }

      const useSupabase =
        Boolean(sb.url && sb.anonKey) && (cfg.mode === 'supabase' || cfg.mode === 'auto');
      if (useSupabase) {
        const headers = new HttpHeaders({
          apikey: sb.anonKey,
          Authorization: `Bearer ${sb.anonKey}`,
          'Content-Type': 'application/json'
        });

        await firstValueFrom(
          this.http.post<void>(
            `${sb.url}/auth/v1/otp`,
            {
              email: cleanEmail,
              create_user: true,
              data: {
                name: cleanUsername,
                username: cleanUsername
              },
              email_redirect_to: window.location.origin
            },
            { headers }
          )
        );

        return {
          sent: true,
          message: `Verificação enviada para ${cleanEmail} via Supabase. Confira seu e-mail.`,
          providerUsed: 'supabase'
        };
      }

      return {
        sent: true,
        message: `Nenhum serviço de e-mail conectado ainda. Código de teste para ${cleanEmail}: ${code}`,
        providerUsed: 'local-preview'
      };
    } catch (err) {
      throw new Error(extractHttpErrorText(err, 'Falha ao enviar o token por e-mail'));
    } finally {
      this.sending.set(false);
    }
  }

  async verifyEmailToken(
    email: string,
    token: string
  ): Promise<EmailTokenValidationResult> {
    const cleanEmail = email.trim();
    const cleanToken = token.trim();
    this.verifying.set(true);

    const cfg = this.config();
    const sb = this.supabase.config();

    try {
      if (cfg.webhookVerifyUrl) {
        const verifyRes = await firstValueFrom(
          this.http.post<{ valid?: boolean; message?: string; userId?: string }>(
            cfg.webhookVerifyUrl,
            { email: cleanEmail, token: cleanToken },
            { headers: new HttpHeaders({ 'Content-Type': 'application/json' }) }
          )
        );
        if (verifyRes?.valid === false) {
          return {
            valid: false,
            message: verifyRes.message || 'Token inválido.'
          };
        }
        return {
          valid: true,
          message: verifyRes?.message || 'E-mail verificado.',
          userId: verifyRes?.userId
        };
      }

      if (Boolean(cfg.webhookUrl || (cfg.emailJsServiceId && cfg.emailJsTemplateId && cfg.emailJsPublicKey))) {
        const expected = this.lastGeneratedCode();
        const isMatch = Boolean(cleanToken) && (!expected || cleanToken === expected);
        return {
          valid: isMatch,
          message: isMatch ? 'Token confirmado.' : 'Token incorreto. Confira o código no seu e-mail.'
        };
      }

      if (Boolean(sb.url && sb.anonKey) && (cfg.mode === 'supabase' || cfg.mode === 'auto')) {
        const headers = new HttpHeaders({
          apikey: sb.anonKey,
          Authorization: `Bearer ${sb.anonKey}`,
          'Content-Type': 'application/json'
        });

        const res = await firstValueFrom(
          this.http.post<{
            access_token?: string;
            user?: { id?: string };
            id?: string;
          }>(
            `${sb.url}/auth/v1/verify`,
            {
              email: cleanEmail,
              token: cleanToken,
              type: 'email'
            },
            { headers }
          )
        );

        const accessToken = res.access_token ?? '';
        if (accessToken) {
          this.supabase.setAccessToken(accessToken);
        }

        return {
          valid: true,
          message: 'E-mail verificado com sucesso.',
          accessToken,
          userId: res.user?.id ?? res.id
        };
      }

      const expected = this.lastGeneratedCode();
      const validLocal = Boolean(cleanToken) && (!expected || cleanToken === expected);
      return {
        valid: validLocal,
        message: validLocal ? 'Token validado.' : 'Código inválido.'
      };
    } catch (err) {
      return {
        valid: false,
        message: extractHttpErrorText(err, 'Falha ao validar o token.')
      };
    } finally {
      this.verifying.set(false);
    }
  }
}

import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { EmailService } from './core/services/email.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(),
    provideRouter(routes),
    provideAppInitializer(() => {
      const emailService = inject(EmailService);
      emailService.saveProviderConfig({
        mode: 'emailjs',
        webhookUrl: '',
        webhookVerifyUrl: '',
        emailJsServiceId: 'service_c30fxbm',
        emailJsTemplateId: 'template_2znqtro',
        emailJsPublicKey: 'GJNZizmAf-6cliN7y'
      });
    })
  ]
};

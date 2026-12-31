import {
  ApplicationConfig, LOCALE_ID, inject, isDevMode, provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideServiceWorker } from '@angular/service-worker';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { firstValueFrom } from 'rxjs';

import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
import { AuthService } from './core/auth/auth.service';
import { paginadorEmPortugues } from './core/i18n/paginador-pt-br';

registerLocaleData(localePt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    // Datas e numeros no formato brasileiro (1.234,56 e 31/12/2026).
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    { provide: MatPaginatorIntl, useFactory: paginadorEmPortugues },
    // Com token guardado, carrega o perfil ANTES de rotear: as guardas de tela
    // dependem das permissoes do /me, e sem isso um F5 cairia sempre no /inicio.
    provideAppInitializer(() => {
      const auth = inject(AuthService);
      if (!auth.token) {
        return;
      }
      return firstValueFrom(auth.carregarPerfil()).catch(() => {
        // Token velho ou invalido: comeca deslogado, sem travar a inicializacao.
        localStorage.removeItem('barbearia.token');
      });
    }),
  ],
};

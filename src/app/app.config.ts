import {
  ApplicationConfig,
  PLATFORM_ID,
  inject,
  LOCALE_ID,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { isPlatformBrowser, registerLocaleData } from '@angular/common';
import localeEsGt from '@angular/common/locales/es-GT';
import { provideRouter } from '@angular/router';
import { provideFirebaseApp, initializeApp } from '@angular/fire/app';
import { provideFirestore, getFirestore } from '@angular/fire/firestore';
import { routes } from './app.routes';
import { DemoCatalogSeeder } from './data/demo-catalog-seeder.service';
import { environment, isFirebaseConfigured } from './environments/environment';

registerLocaleData(localeEsGt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: LOCALE_ID, useValue: 'es-GT' },
    provideAppInitializer(() => {
      if (!isPlatformBrowser(inject(PLATFORM_ID))) {
        return;
      }

      return inject(DemoCatalogSeeder)
        .seedIfMissing()
        .catch((error: unknown) =>
          console.error('No se pudo cargar el catálogo de ejemplo.', error),
        );
    }),
    ...(isFirebaseConfigured
      ? [
          provideFirebaseApp(() => initializeApp(environment.firebase)),
          provideFirestore(() => getFirestore()),
        ]
      : []),
  ],
};

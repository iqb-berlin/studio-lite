import {
  enableProdMode, ApplicationModule, importProvidersFrom, provideZoneChangeDetection, inject, LOCALE_ID
} from '@angular/core';

import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {
  TranslateModule,
  TranslateLoader,
  TranslateService, TranslateParser
} from '@ngx-translate/core';
import { IqbComponentsModule } from '@studio-lite-lib/iqb-components';
import {
  provideRouter, RouteReuseStrategy, UrlSerializer, withRouterConfig
} from '@angular/router';
import { DEFAULT_UI_LANGUAGE } from '@studio-lite/shared-code';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatMenuModule } from '@angular/material/menu';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatButtonModule } from '@angular/material/button';
import { MatPaginatorModule, MatPaginatorIntl } from '@angular/material/paginator';
import { BrowserModule, bootstrapApplication } from '@angular/platform-browser';
import {
  HTTP_INTERCEPTORS, HttpClient, provideHttpClient, withInterceptorsFromDi
} from '@angular/common/http';
import { provideDateFnsAdapter } from '@angular/material-date-fns-adapter';
import { MAT_DATE_LOCALE } from '@angular/material/core';
import { LocationStrategy, HashLocationStrategy, registerLocaleData } from '@angular/common';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { IqbGateInterceptor, provideIqbGate } from '@iqb/gate-angular';
import { PaginatorIntlService } from './app/services/paginator-intl.service';
import { gateTextsFrom } from './app/utils/gate-texts';
import { AuthInterceptor } from './app/interceptors/auth.interceptor';
import { APP_ROUTES } from './app/app.routes';
import { MetadataModule } from './app/modules/metadata/metadata.module';
import { AppComponent } from './app/app.component';
import { environment } from './environments/environment';
import { BackendService } from './app/services/backend.service';
import { createTranslateLoader } from './app/services/translation-loader';
import { LanguageService } from './app/services/language.service';
import { LanguageUrlSerializer } from './app/services/language-url-serializer';
import { UI_LOCALE_DATA } from './app/services/ui-locale-data';
import { AreaRouteReuseStrategy } from './app/classes/area-route-reuse-strategy.class';
// Named, not the whole file: esbuild then keeps just the version string in the bundle -- a default
// import would ship all of package.json, dependency list included, to the browser.
import { version as appVersion } from '../../../package.json';

if (environment.production) {
  enableProdMode();
}

bootstrapApplication(AppComponent, {
  providers: [
    provideZoneChangeDetection(), provideRouter(APP_ROUTES, withRouterConfig({ onSameUrlNavigation: 'reload' })),
    { provide: UrlSerializer, useClass: LanguageUrlSerializer },
    // another workspace, group or review by its address is built anew, as from the start page (#2242)
    { provide: RouteReuseStrategy, useClass: AreaRouteReuseStrategy },
    provideHttpClient(withInterceptorsFromDi()),
    importProvidersFrom(
      ApplicationModule,
      BrowserModule,
      MatButtonModule,
      MatFormFieldModule,
      MatMenuModule,
      MatToolbarModule,
      MatIconModule,
      MatInputModule,
      MatTooltipModule,
      MatDialogModule,
      MatCardModule,
      MatTabsModule,
      MatTableModule,
      ReactiveFormsModule,
      MatProgressSpinnerModule,
      MatSnackBarModule,
      MatPaginatorModule,
      IqbComponentsModule.forRoot(),
      MetadataModule,
      TranslateModule.forRoot({
        defaultLanguage: DEFAULT_UI_LANGUAGE,
        loader: {
          provide: TranslateLoader,
          useFactory: createTranslateLoader,
          deps: [HttpClient]
        }
      }),
      MatCheckboxModule,
      MatSelectModule,
      FormsModule
    ),
    BackendService,
    MatDialog,
    {
      provide: MatPaginatorIntl,
      useClass: PaginatorIntlService,
      deps: [TranslateService, TranslateParser]
    },
    {
      provide: LocationStrategy,
      useClass: HashLocationStrategy
    },
    {
      provide: MAT_DATE_LOCALE,
      useFactory: () => UI_LOCALE_DATA[inject(LanguageService).active.code].dateFns
    },
    {
      // The date pipe's locale; without it every date pipe ran in en-US whatever the language. Its
      // data are registered here, so that nothing that reads the locale can come before them.
      provide: LOCALE_ID,
      useFactory: () => {
        const { code, locale } = inject(LanguageService).active;
        registerLocaleData(UI_LOCALE_DATA[code].angular);
        return locale;
      }
    },
    provideDateFnsAdapter(),
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor,
      multi: true
    },
    // After the AuthInterceptor: a save the gateway (iqb-gate) asks to confirm is repeated with the token
    {
      provide: HTTP_INTERCEPTORS,
      useClass: IqbGateInterceptor,
      multi: true
    },
    provideIqbGate({ texts: () => gateTextsFrom(inject(TranslateService)) }),
    {
      provide: 'SERVER_URL',
      useValue: environment.backendUrl
    },
    {
      provide: 'APP_PUBLISHER',
      useValue: 'IQB - Institut zur Qualitätsentwicklung im Bildungswesen'
    },
    {
      provide: 'APP_NAME',
      useValue: 'IQB-Studio'
    },
    {
      // from package.json, the one place a release raises it (#1643)
      provide: 'APP_VERSION',
      useValue: appVersion
    }
  ]
});

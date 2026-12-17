import {
  Component, inject, OnDestroy, OnInit, signal
} from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  UntypedFormBuilder, UntypedFormGroup, FormsModule, ReactiveFormsModule
} from '@angular/forms';
import { Subject, Subscription, takeUntil } from 'rxjs';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { MatButton } from '@angular/material/button';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { MatOption } from '@angular/material/core';
import { MatSelect } from '@angular/material/select';
import { MatDatepickerInput, MatDatepickerToggle, MatDatepicker } from '@angular/material/datepicker';
import { MatInput } from '@angular/material/input';
import { MatFormField, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatTab, MatTabGroup, MatTabLabel } from '@angular/material/tabs';
import { DEFAULT_UI_LANGUAGE, LOCALIZED_CONFIG_TEXTS } from '@studio-lite/shared-code';

import { ToTimePipe } from '../../pipes/to-time.pipe';
import { AppConfig } from '../../../../classes/app-config.class';
import { defaultAppConfig } from '../../../../services/app.service';
import { BackendService } from '../../services/backend.service';
import { SaveLock } from '../../../../classes/save-lock.class';
import { LanguageService } from '../../../../services/language.service';
import {
  localizedFormValue, localizedTextsForm, localizedTextsFromForm
} from '../../../../utils/localized-form.utils';

@Component({
  selector: 'studio-lite-app-config',
  templateUrl: './app-config.component.html',
  styleUrls: ['./app-config.component.scss'],

  imports: [
    FormsModule, ReactiveFormsModule, MatFormField, MatLabel, MatInput, MatDatepickerInput, MatDatepickerToggle,
    MatSuffix, MatDatepicker, MatSelect, MatOption, CdkTextareaAutosize, MatButton, TranslateModule, ToTimePipe,
    MatTabGroup, MatTab, MatTabLabel
  ]
})

export class AppConfigComponent implements OnInit, OnDestroy {
  // A copy: the default is shared, among others with the start page, and this form writes into it (#1964).
  appConfig = { ...defaultAppConfig };
  // A tab per language, in the order of the language menu; the time of the warning holds for all of them.
  readonly languages = inject(LanguageService).languages;
  readonly defaultLanguage = DEFAULT_UI_LANGUAGE;

  configForm: UntypedFormGroup;
  dataChanged = false;
  // One save at a time, and what it sent: what is entered meanwhile stays a change (#2094).
  readonly save = new SaveLock();
  private configDataChangedSubscription: Subscription | null = null;
  private readonly configNotLoadedState = signal(false);
  // Without the stored config the form is not shown: saving it would replace that config (#1968).
  readonly configNotLoaded = this.configNotLoadedState.asReadonly();
  private ngUnsubscribe = new Subject<void>();
  warningIsExpired = false;
  expiredHours: number[] = [];

  constructor(
    private fb: UntypedFormBuilder,
    private snackBar: MatSnackBar,
    private backendService: BackendService,
    private translateService: TranslateService
  ) {
    this.configForm = this.fb.group({
      texts: localizedTextsForm(this.fb, this.languages, LOCALIZED_CONFIG_TEXTS),
      // Empty without a stored end: such a warning stands until it is removed or given an end. A day
      // filled in here would be saved with any other text and end the warning at once (#2557).
      globalWarningExpiredDay: this.fb.control(null),
      globalWarningExpiredHour: this.fb.control('')
    });
    this.offerHourWithDay();
    this.createExpiredHours();
  }

  private createExpiredHours(): void {
    for (let i = 0; i < 24; i++) {
      this.expiredHours.push(i);
    }
  }

  // An hour ends a warning only on a day. Offered without one, an hour alone would be saved and end nothing,
  // while the day the card used to fill in made it end today (#2557).
  private offerHourWithDay(): void {
    const hour = this.configForm.get('globalWarningExpiredHour');
    if (this.configForm.get('globalWarningExpiredDay')?.value) {
      hour?.enable({ emitEvent: false });
    } else {
      hour?.disable({ emitEvent: false });
    }
  }

  ngOnInit(): void {
    this.updateFormFields();
  }

  updateFormFields(): void {
    this.backendService.getAppConfig().pipe(takeUntil(this.ngUnsubscribe)).subscribe(appConfig => {
      if (this.configDataChangedSubscription !== null) {
        this.configDataChangedSubscription.unsubscribe();
        this.configDataChangedSubscription = null;
      }
      this.configNotLoadedState.set(!appConfig);
      if (appConfig) {
        // Taken whole, so that a text emptied by an admin stays empty and saving keeps the loaded
        // fields the form does not show (#1964).
        this.appConfig = {
          ...defaultAppConfig,
          ...appConfig,
          globalWarningExpiredDay: appConfig.globalWarningExpiredDay ?
            new Date(appConfig.globalWarningExpiredDay) : undefined
        };
        if (this.configForm) {
          this.configForm.setValue({
            texts: localizedFormValue(this.appConfig, this.languages, LOCALIZED_CONFIG_TEXTS),
            globalWarningExpiredDay: this.appConfig.globalWarningExpiredDay ?? null,
            globalWarningExpiredHour: this.appConfig.globalWarningExpiredHour
          }, { emitEvent: false });
          this.offerHourWithDay();
        }
      }
      this.warningIsExpired = AppConfig.isExpired(
        this.appConfig.globalWarningExpiredDay,
        this.appConfig.globalWarningExpiredHour
      );
      if (this.configForm) {
        this.configDataChangedSubscription = this.configForm.valueChanges.subscribe(() => {
          if (this.configForm && this.appConfig) {
            this.offerHourWithDay();
            this.appConfig.globalWarningExpiredDay = this.configForm.get('globalWarningExpiredDay')?.value;
            this.appConfig.globalWarningExpiredHour = this.configForm.get('globalWarningExpiredHour')?.value;
            this.warningIsExpired = AppConfig.isExpired(
              this.appConfig.globalWarningExpiredDay,
              this.appConfig.globalWarningExpiredHour
            );
            this.dataChanged = true;
          }
        });
      }
    });
  }

  saveData(): void {
    if (this.appConfig && this.configForm) {
      if (!this.save.start(this.configForm.getRawValue())) return;
      Object.assign(
        this.appConfig,
        localizedTextsFromForm(this.appConfig, this.configForm.get('texts')?.value, LOCALIZED_CONFIG_TEXTS)
      );
      this.appConfig.globalWarningExpiredDay = this.configForm.get('globalWarningExpiredDay')?.value;
      this.appConfig.globalWarningExpiredHour = this.configForm.get('globalWarningExpiredHour')?.value;
      this.backendService.setAppConfig(this.appConfig).subscribe(isOk => {
        this.save.finish();
        if (isOk) {
          this.snackBar.open(
            this.translateService.instant('config.config-data-saved'),
            '',
            { duration: 3000 }
          );
          this.dataChanged = this.save.differsFromSent(this.configForm.getRawValue());
        } else {
          this.snackBar.open(
            this.translateService.instant('config.config-data-not-saved'),
            this.translateService.instant('error'),
            { duration: 3000 }
          );
        }
      });
    }
  }

  ngOnDestroy(): void {
    if (this.configDataChangedSubscription !== null) this.configDataChangedSubscription.unsubscribe();
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}

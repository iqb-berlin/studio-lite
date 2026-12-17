import { Component, inject, Input } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { DatePipe } from '@angular/common';
import { I18nService } from '../../services/i18n.service';

@Component({
  selector: 'studio-lite-unit-last-changes',
  templateUrl: './unit-last-changes.component.html',
  styleUrls: ['./unit-last-changes.component.scss'],
  imports: [DatePipe, TranslateModule]
})
export class UnitLastChangesComponent {
  // the dates in the format of the interface language, as beside them in comments and lists (#2552)
  readonly i18nService = inject(I18nService);
  @Input() lastChangedDefinition!: Date | undefined | null;
  @Input() lastChangedMetadata!: Date | undefined | null;
  @Input() lastChangedScheme!: Date | undefined | null;
  @Input() lastChangedDefinitionUser!: string | undefined | null;
  @Input() lastChangedMetadataUser!: string | undefined | null;
  @Input() lastChangedSchemeUser!: string | undefined | null;
}

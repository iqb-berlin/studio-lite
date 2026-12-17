import {
  Component, computed, input, output
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import {
  CodingReportPart, CodingReportPartCount, CodingReportSummary
} from '../../utils/coding-report-summary.utils';

/** The colour of a part in its bar: how much a person has to code, and how far the scheme is from fine. */
const TONES: Partial<Record<CodingReportPart, string>> = {
  'coding-type.AUTOMATIC': 'tone-automatic',
  'coding-type.SEMI_AUTOMATIC': 'tone-semi-automatic',
  'coding-type.MANUAL': 'tone-manual',
  'coding-type.NO_RULES': 'tone-none',
  'validation-status.OK': 'tone-ok',
  'validation-status.WARNING': 'tone-warning',
  'validation-status.ERROR': 'tone-error'
};

const toned = (parts: CodingReportPartCount[]) => parts.map(part => ({ ...part, tone: TONES[part.part] ?? '' }));

/**
 * The head of the coding report: its variables in a bar by how they are coded and in one by what the validation
 * found, and lines for those that need more training and for the units whose scheme cannot be used. A part
 * clicked is handed up, for the table below to show only its rows; the report decides what that means.
 */
@Component({
  selector: 'studio-lite-coding-report-summary',
  templateUrl: './coding-report-summary.component.html',
  styleUrls: ['./coding-report-summary.component.scss'],
  imports: [MatTooltip, TranslateModule]
})
export class CodingReportSummaryComponent {
  readonly summary = input.required<CodingReportSummary>();
  /** the part the table shows, if any */
  readonly selected = input<CodingReportPart | null>(null);
  readonly partSelected = output<CodingReportPart>();

  /** Each bar under the name of the column of the table it counts. */
  readonly bars = computed(() => [
    { column: 'codingType', parts: toned(this.summary().codingTypes) },
    { column: 'validation', parts: toned(this.summary().validations) }
  ]);

  /** Each line if it counts any, or if it is chosen: with 0 as well, the choice can be taken back. */
  readonly trainingShown = computed(() => (
    this.summary().increasedTraining > 0 || this.selected() === 'training-effort.INCREASED'
  ));

  readonly unusableShown = computed(() => this.summary().unusableSchemes > 0 || this.selected() === 'unusable-scheme');
}

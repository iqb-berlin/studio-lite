import { Component, computed, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import { UnitCheckLevel } from '../../utils/unit-check.utils';

/** How much a finding of the unit check weighs: an error, or one of the levels below it. */
export type UnitCheckSign = 'error' | UnitCheckLevel;

/**
 * Only an error is filled, as a stop sign; a warning and a hint are outlines. So the three differ in
 * shape and fill as well as in colour, and what fails stands out most (#2263).
 */
const SIGNS: Record<UnitCheckSign, { icon: string; cssClass: string }> = {
  error: { icon: 'report', cssClass: 'error-icon' },
  warning: { icon: 'warning_amber', cssClass: 'warning-icon' },
  hint: { icon: 'info_outline', cssClass: 'info-icon' }
};

/**
 * The sign of a level in the unit check (#2135): beside a section, a finding and in the legend. A screen
 * reader names the level; pointing at the sign explains it (#2263).
 */
@Component({
  selector: 'studio-lite-unit-check-level-icon',
  templateUrl: './unit-check-level-icon.component.html',
  styleUrls: ['./unit-check-level-icon.component.scss'],
  imports: [MatIcon, MatTooltip, TranslateModule]
})
export class UnitCheckLevelIconComponent {
  readonly level = input.required<UnitCheckSign>();
  /** The smaller size, beside a finding and in the legend. */
  readonly compact = input(false);

  protected readonly sign = computed(() => SIGNS[this.level()]);
  // unit-check.level.error, unit-check.level.warning, unit-check.level.hint
  protected readonly labelKey = computed(() => `unit-check.level.${this.level()}`);
  // unit-check.level-explained.error, unit-check.level-explained.warning, unit-check.level-explained.hint
  protected readonly explanationKey = computed(() => `unit-check.level-explained.${this.level()}`);
}

import { Component, computed } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import {
  MatCard, MatCardContent, MatCardHeader, MatCardTitle
} from '@angular/material/card';
import { MatTooltip } from '@angular/material/tooltip';
import { WorkspaceService } from '../../services/workspace.service';
import { distributeStates } from '../../utils/state-distribution.utils';

/**
 * How far the units of the workspace have come, as a table: a column per state, named once in its head, a row for
 * all units and one per unit group once there are several, each with its numbers as text and its bar at the end.
 * A status colour may be pale, so the bar is never the only place a number stands. Only where the workspace group
 * has states; it filters nothing.
 */
@Component({
  selector: 'studio-lite-workspace-state-distribution',
  templateUrl: './workspace-state-distribution.component.html',
  styleUrls: ['./workspace-state-distribution.component.scss'],
  imports: [MatCard, MatCardHeader, MatCardTitle, MatCardContent, MatTooltip, TranslateModule]
})
export class WorkspaceStateDistributionComponent {
  readonly distribution = computed(() => distributeStates(
    this.workspaceService.units(),
    this.workspaceService.states()
  ));

  constructor(private workspaceService: WorkspaceService) {}
}

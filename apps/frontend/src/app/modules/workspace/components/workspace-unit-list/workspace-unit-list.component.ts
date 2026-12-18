import { Component, Inject } from '@angular/core';
import {
  MAT_DIALOG_DATA, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle
} from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitLink } from '../../models/unit-link.interface';
import { UnitLinkPipe } from '../../pipes/unit-link.pipe';

export interface WorkspaceUnitListData {
  title: string;
  units: UnitLink[];
  /** the workspace of the units, where it is not the one open: the admin page lists those of any workspace */
  workspaceId?: number;
}

/**
 * The units behind a number or a part of a graphic of the overview, as a table of links to their properties.
 * In a card, the list of a workspace of a hundred units would be longer than the card. A link followed closes
 * the dialog. The sizes and the items only where the units come with them.
 */
@Component({
  templateUrl: './workspace-unit-list.component.html',
  styleUrls: ['./workspace-unit-list.component.scss'],
  imports: [
    MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatButton, RouterLink, TranslateModule,
    UnitLinkPipe
  ]
})
export class WorkspaceUnitListComponent {
  readonly workspaceId: number;
  /** the tab pinned beside the unit last, which comes back with the unit opened */
  readonly pinnedTab: string | null;
  readonly withSizes: boolean;
  readonly withItems: boolean;

  constructor(
    @Inject(MAT_DIALOG_DATA) readonly data: WorkspaceUnitListData,
    workspaceService: WorkspaceService
  ) {
    this.workspaceId = data.workspaceId ?? workspaceService.selectedWorkspaceId;
    // pinned in the workspace open: one pinned in another workspace does not come with a unit of this one
    this.pinnedTab = this.workspaceId === workspaceService.selectedWorkspaceId ? workspaceService.pinnedTab() : null;
    this.withSizes = data.units.some(unit => !!unit.size);
    this.withItems = data.units.some(unit => !!unit.items);
  }
}

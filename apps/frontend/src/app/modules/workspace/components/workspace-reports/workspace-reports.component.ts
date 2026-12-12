import { Component, computed } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatTabLink, MatTabNav, MatTabNavPanel } from '@angular/material/tabs';
import { TranslateModule } from '@ngx-translate/core';
import { WorkspaceService } from '../../services/workspace.service';

/** Each report's path, and its name as the workspace menu gives it. */
const REPORTS = [
  { path: 'metadata', label: 'workspace.metadata' },
  { path: 'coding', label: 'workspace.coding' },
  { path: 'codebook', label: 'workspace.coding-book' }
];

/**
 * The workspace's reports, a page each under a tab bar of their own: the metadata of chosen units, the coding
 * of all of them, and the codebook. They opened as dialogs from the workspace menu before; as pages they have
 * the room of the tab and an address of their own. Where units are not coded, there is no coding report.
 */
@Component({
  selector: 'studio-lite-workspace-reports',
  templateUrl: './workspace-reports.component.html',
  styleUrls: ['./workspace-reports.component.scss'],
  imports: [MatTabNav, MatTabLink, MatTabNavPanel, RouterLink, RouterLinkActive, RouterOutlet, TranslateModule]
})
export class WorkspaceReportsComponent {
  readonly reports = computed(() => REPORTS
    .filter(report => report.path !== 'coding' || this.workspaceService.codingShown()));

  constructor(private workspaceService: WorkspaceService) {}
}

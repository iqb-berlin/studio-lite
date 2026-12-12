import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute, NavigationEnd, Router, RouterOutlet
} from '@angular/router';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { TranslateModule } from '@ngx-translate/core';
import { filter, map } from 'rxjs';
import { WorkspaceService } from '../../services/workspace.service';

/** Each report's path, and its name as the workspace menu gives it. */
const REPORTS = [
  { path: 'metadata', label: 'workspace.metadata' },
  { path: 'coding', label: 'workspace.coding' },
  { path: 'codebook', label: 'workspace.coding-book' }
];

/**
 * The workspace's reports, a page each under a switch of their own: the metadata of chosen units, the coding
 * of all of them, and the codebook. They opened as dialogs from the workspace menu before; as pages they have
 * the room of the tab and an address of their own. Where units are not coded, there is no coding report.
 */
@Component({
  selector: 'studio-lite-workspace-reports',
  templateUrl: './workspace-reports.component.html',
  styleUrls: ['./workspace-reports.component.scss'],
  imports: [MatButtonToggleGroup, MatButtonToggle, RouterOutlet, TranslateModule]
})
export class WorkspaceReportsComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly reports = computed(() => REPORTS
    .filter(report => report.path !== 'coding' || this.workspaceService.codingShown()));

  /** The path of the report the address shows, so that the switch follows a link, the browser's back as well. */
  readonly shownReport = toSignal(
    this.router.events.pipe(filter(event => event instanceof NavigationEnd), map(() => this.reportOfRoute())),
    { initialValue: this.reportOfRoute() }
  );

  constructor(private workspaceService: WorkspaceService) {}

  /** Opens a report; a unit chosen beforehand stays chosen from one report to the next. */
  showReport(path: string): void {
    this.router.navigate([path], { relativeTo: this.route, queryParamsHandling: 'preserve' });
  }

  private reportOfRoute(): string {
    return this.route.snapshot.firstChild?.routeConfig?.path ?? '';
  }
}

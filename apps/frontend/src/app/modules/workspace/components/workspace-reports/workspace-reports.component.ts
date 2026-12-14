import {
  Component, computed, effect, inject
} from '@angular/core';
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
 * of all of them, and the codebook. The workspace menu opens each of them as a dialog as well. Where units are
 * not coded, there is no coding report.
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
  private readonly workspaceService = inject(WorkspaceService);

  readonly reports = computed(() => REPORTS
    .filter(report => report.path !== 'coding' || this.workspaceService.codingShown()));

  /** The path of the report the address shows, so that the switch follows a link, the browser's back as well. */
  readonly shownReport = toSignal(
    this.router.events.pipe(filter(event => event instanceof NavigationEnd), map(() => this.reportOfRoute())),
    { initialValue: this.reportOfRoute() }
  );

  constructor() {
    // Without its switch, the coding report stood under none of them: reached by the address, a bookmark, or
    // shown when its workspace hid the coding. The metadata take its place, as the first report there is.
    effect(() => {
      if (this.shownReport() === 'coding' && this.workspaceService.settingsLoaded() &&
        !this.workspaceService.codingShown()) {
        this.router.navigate(['metadata'], { relativeTo: this.route, replaceUrl: true });
      }
    });
  }

  showReport(path: string): void {
    this.router.navigate([path], { relativeTo: this.route });
  }

  private reportOfRoute(): string {
    return this.route.snapshot.firstChild?.routeConfig?.path ?? '';
  }
}

import {
  Directive, HostListener, input, OnDestroy
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { SelectUnitDirective } from './select-unit.directive';
import { WorkspaceService } from '../services/workspace.service';
import { WorkspaceBackendService } from '../services/workspace-backend.service';

/**
 * Opens a unit when its element is clicked, as a click in the unit list does: on the tab chosen, and with the tab
 * pinned coming back. The bar above the list names this way the unit the session still edits (#87).
 */
@Directive({
  selector: '[studioLiteOpenUnit]'
})
export class OpenUnitDirective extends SelectUnitDirective implements OnDestroy {
  readonly unitId = input.required<number>({ alias: 'studioLiteOpenUnit' });
  ngUnsubscribe = new Subject<void>();

  constructor(
    public workspaceService: WorkspaceService,
    public router: Router,
    public route: ActivatedRoute,
    public backendService: WorkspaceBackendService
  ) {
    super();
  }

  @HostListener('click')
  open(): void {
    this.selectUnit(this.unitId());
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}

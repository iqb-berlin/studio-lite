import { Component, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { Subject } from 'rxjs';
import { SelectUnitDirective } from '../../directives/select-unit.directive';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';

@Component({
  selector: 'studio-lite-update-units-button',
  templateUrl: './update-units-button.component.html',
  styleUrls: ['./update-units-button.component.scss'],
  imports: [MatIconButton, MatIcon, MatTooltip, TranslateModule]
})
export class UpdateUnitsButtonComponent extends SelectUnitDirective implements OnDestroy {
  ngUnsubscribe = new Subject<void>();
  constructor(
    public workspaceService: WorkspaceService,
    public router: Router,
    public route: ActivatedRoute,
    public backendService: WorkspaceBackendService
  ) {
    super();
  }

  // the list asked for is of the workspace left: arriving later, it would show there, or lead back into it (#2480)
  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}

import {
  Component, inject, OnDestroy, signal
} from '@angular/core';
import {
  MAT_DIALOG_DATA, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle
} from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Subject, takeUntil } from 'rxjs';
import { AssignedWorkspaceDto } from '@studio-lite-lib/api-dto';
import { BackendService } from '../../services/backend.service';

/** The account whose workspaces the dialog shows. */
export interface UserWorkspacesData {
  id: number;
  name: string;
}

/**
 * The workspaces an account is assigned to, with its role in each, as an administrator looks them up
 * before deleting it (#942). An administrator's access to every workspace without an assignment is
 * not among them. Loaded when the dialog opens; a failed load is said as such, so that it is not
 * taken for an account without a workspace.
 */
@Component({
  selector: 'studio-lite-user-workspaces',
  templateUrl: './user-workspaces.component.html',
  styleUrls: ['./user-workspaces.component.scss'],
  imports: [
    MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatButton, MatProgressSpinner,
    TranslateModule
  ]
})
export class UserWorkspacesComponent implements OnDestroy {
  private readonly data: UserWorkspacesData = inject(MAT_DIALOG_DATA);
  readonly title: string = inject(TranslateService).instant('user.workspaces-of', { name: this.data.name });
  // undefined while loading, null when loading failed
  private readonly workspacesState = signal<AssignedWorkspaceDto[] | null | undefined>(undefined);
  readonly workspaces = this.workspacesState.asReadonly();
  private readonly ngUnsubscribe = new Subject<void>();

  constructor() {
    inject(BackendService).getUserWorkspaces(this.data.id)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(workspaces => this.workspacesState.set(workspaces));
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}

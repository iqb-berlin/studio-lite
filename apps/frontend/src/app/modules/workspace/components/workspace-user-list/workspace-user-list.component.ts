import {
  Component, inject, OnDestroy, OnInit, signal
} from '@angular/core';
import { UsersInWorkspaceDto } from '@studio-lite-lib/api-dto';
import { MatDialogRef } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { Subject, takeUntil } from 'rxjs';
import { UserListComponent } from '../user-list/user-list.component';
import { WorkspacePageComponent } from '../workspace-page/workspace-page.component';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { WorkspaceService } from '../../services/workspace.service';

/**
 * The users of the workspace: those with access to it, and the administrators of its group and of the studio,
 * who reach it as well. A tab of the workspace, and the dialog the workspace menu opens; the page loads the list
 * itself in both.
 */
@Component({
  selector: 'studio-lite-workspace-user-list',
  templateUrl: './workspace-user-list.component.html',
  styleUrls: ['./workspace-user-list.component.scss'],
  imports: [WorkspacePageComponent, UserListComponent, TranslateModule]
})
export class WorkspaceUserListComponent implements OnInit, OnDestroy {
  private readonly backendService = inject(WorkspaceBackendService);
  private readonly workspaceService = inject(WorkspaceService);
  private readonly dialogRef = inject(MatDialogRef, { optional: true });
  /** The users once loaded; `null` before, and when the backend refuses them, which the interceptor reports. */
  readonly userList = signal<UsersInWorkspaceDto | null>(null);
  private readonly ngUnsubscribe = new Subject<void>();

  ngOnInit(): void {
    this.backendService.getUsersList(this.workspaceService.selectedWorkspaceId)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(users => {
        if (typeof users !== 'boolean') {
          this.userList.set(users);
        } else {
          // the menu opened no dialog without the users; one stays empty, beside the interceptor's report
          this.dialogRef?.close();
        }
      });
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { of } from 'rxjs';
import { UsersInWorkspaceDto } from '@studio-lite-lib/api-dto';
import { WorkspaceUserListComponent } from './workspace-user-list.component';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { WorkspaceService } from '../../services/workspace.service';

describe('WorkspaceUserListComponent', () => {
  let fixture: ComponentFixture<WorkspaceUserListComponent>;
  let backendService: DeepMocked<WorkspaceBackendService>;

  const create = (answer: UsersInWorkspaceDto | boolean) => {
    backendService = createMock<WorkspaceBackendService>();
    backendService.getUsersList.mockReturnValue(of(answer));
    TestBed.configureTestingModule({
      imports: [WorkspaceUserListComponent, TranslateModule.forRoot()],
      providers: [
        { provide: WorkspaceBackendService, useValue: backendService },
        { provide: WorkspaceService, useValue: { selectedWorkspaceId: 7 } }
      ]
    });
    fixture = TestBed.createComponent(WorkspaceUserListComponent);
    fixture.detectChanges();
  };

  it('should list the users the backend sends for the workspace', () => {
    const users: UsersInWorkspaceDto = { users: [], workspaceGroupAdmins: [], admins: [] };
    create(users);

    expect(backendService.getUsersList.mock.calls).toEqual([[7]]);
    expect(fixture.componentInstance.userList()).toBe(users);
    expect(fixture.nativeElement.textContent).toContain('workspace.no-regular-users');
  });

  // the interceptor reports the failure
  it('should list no users when the backend refuses them', () => {
    create(false);

    expect(fixture.componentInstance.userList()).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('workspace.no-regular-users');
  });
});

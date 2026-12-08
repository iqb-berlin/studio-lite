import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Observable, of, Subject } from 'rxjs';
import { AssignedWorkspaceDto } from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import { UserWorkspacesComponent } from './user-workspaces.component';
import { BackendService } from '../../services/backend.service';

// What an administrator looks up before deleting an account (#942)
describe('UserWorkspacesComponent', () => {
  let fixture: ComponentFixture<UserWorkspacesComponent>;
  let getUserWorkspaces: jest.Mock;

  const texts: Record<string, string> = {
    'access-rights.access-level-1': 'Kommentierer:in',
    'access-rights.access-level-4': 'Admin',
    'user.no-workspaces': 'keine',
    'user.workspaces-not-loaded': 'nicht geladen'
  };

  const open = (answer: Observable<AssignedWorkspaceDto[] | null>): HTMLElement => {
    getUserWorkspaces.mockReturnValue(answer);
    fixture = TestBed.createComponent(UserWorkspacesComponent);
    fixture.detectChanges();
    return fixture.nativeElement;
  };

  const workspace = (groupName: string, name: string, accessLevel: AccessLevel): AssignedWorkspaceDto => ({
    id: name.length, name, groupId: 1, groupName, accessLevel
  });

  beforeEach(async () => {
    getUserWorkspaces = jest.fn();
    await TestBed.configureTestingModule({
      imports: [UserWorkspacesComponent, TranslateModule.forRoot()],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { id: 3, name: 'hugo' } },
        { provide: BackendService, useValue: { getUserWorkspaces } }
      ]
    }).compileComponents();
    const translateService = TestBed.inject(TranslateService);
    translateService.setTranslation('de', texts);
    translateService.use('de');
  });

  it('should list the workspaces of the account it was opened for, with the role in each', () => {
    const element = open(of([
      workspace('Deutsch', 'Lesen', AccessLevel.Super),
      workspace('Mathe', 'Zahlen', AccessLevel.Commenter)
    ]));

    expect(getUserWorkspaces).toHaveBeenCalledWith(3);
    expect(Array.from(element.querySelectorAll('[data-cy="user-workspaces-row"]'))
      .map(row => Array.from(row.children).map(cell => cell.textContent?.trim())))
      .toEqual([['Deutsch', 'Lesen', 'Admin'], ['Mathe', 'Zahlen', 'Kommentierer:in']]);
  });

  it('should say so when the account is assigned to no workspace', () => {
    const element = open(of([]));

    expect(element.querySelector('[data-cy="user-workspaces-none"]')?.textContent?.trim()).toBe('keine');
    expect(element.querySelector('[data-cy="user-workspaces-table"]')).toBeNull();
  });

  // Taken for an account without a workspace, a failed load could have it deleted
  it('should tell a failed load apart from an account without a workspace', () => {
    const element = open(of(null));

    expect(element.querySelector('[data-cy="user-workspaces-not-loaded"]')?.textContent?.trim())
      .toBe('nicht geladen');
    expect(element.querySelector('[data-cy="user-workspaces-none"]')).toBeNull();
  });

  it('should say nothing about the workspaces while they load', () => {
    const element = open(new Subject<AssignedWorkspaceDto[] | null>());

    expect(element.querySelector('[data-cy="user-workspaces-none"]')).toBeNull();
    expect(element.querySelector('[data-cy="user-workspaces-not-loaded"]')).toBeNull();
    expect(element.querySelector('[data-cy="user-workspaces-table"]')).toBeNull();
  });
});

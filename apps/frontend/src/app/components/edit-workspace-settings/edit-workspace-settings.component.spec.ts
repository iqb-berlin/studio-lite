import {
  Component, input, output
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { createMock } from '@golevelup/ts-jest';
import { WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { EditWorkspaceSettingsComponent } from './edit-workspace-settings.component';
import { WorkspaceService } from '../../modules/workspace/services/workspace.service';
import { WorkspaceSettingsFormComponent } from '../workspace-settings-form/workspace-settings-form.component';

@Component({ selector: 'studio-lite-workspace-settings-form', template: '', standalone: true })
class MockWorkspaceSettingsFormComponent {
  readonly settings = input.required<WorkspaceSettingsDto>();
  readonly groupId = input.required<number>();
  readonly settingsChange = output<WorkspaceSettingsDto>();
}

describe('EditWorkspaceSettingsComponent', () => {
  let fixture: ComponentFixture<EditWorkspaceSettingsComponent>;
  let dialogRef: MatDialogRef<EditWorkspaceSettingsComponent>;
  const settings = { defaultEditor: 'editor1', defaultPlayer: 'player1', defaultSchemer: 'schemer1' };

  const openDialog = (groupId: number): void => {
    dialogRef = createMock<MatDialogRef<EditWorkspaceSettingsComponent>>();
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot(), EditWorkspaceSettingsComponent],
      providers: [
        { provide: WorkspaceService, useValue: createMock<WorkspaceService>({ groupId: 99 }) },
        { provide: MAT_DIALOG_DATA, useValue: { settings, selectedRow: { id: 1, groupId } } },
        { provide: MatDialogRef, useValue: dialogRef }
      ]
    }).overrideComponent(EditWorkspaceSettingsComponent, {
      remove: { imports: [WorkspaceSettingsFormComponent] },
      add: { imports: [MockWorkspaceSettingsFormComponent] }
    });
    fixture = TestBed.createComponent(EditWorkspaceSettingsComponent);
    fixture.detectChanges();
  };
  const form = () => fixture.debugElement.query(By.directive(MockWorkspaceSettingsFormComponent))
    .componentInstance as MockWorkspaceSettingsFormComponent;
  const save = () => (fixture.debugElement.query(By.css('[data-cy="edit-workspace-settings-submit-button"]'))
    .nativeElement as HTMLElement).click();

  it('closes with the settings as the form edited them', () => {
    openDialog(10);
    form().settingsChange.emit({ ...settings, defaultEditor: 'editor2' });
    fixture.detectChanges();

    save();

    expect(jest.mocked(dialogRef.close).mock.calls).toEqual([[{ ...settings, defaultEditor: 'editor2' }]]);
  });

  it('closes with the settings as given while the form changed nothing', () => {
    openDialog(10);

    save();

    expect(jest.mocked(dialogRef.close).mock.calls).toEqual([[settings]]);
  });

  it.each([[10, 10], [0, 99]])('offers the profiles of group %s, or of the workspace open', (row, group) => {
    openDialog(row);

    expect(form().groupId()).toBe(group);
  });
});

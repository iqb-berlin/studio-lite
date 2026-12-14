import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconModule } from '@angular/material/icon';
import { TranslateModule } from '@ngx-translate/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonModule } from '@angular/material/button';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { UnitInListDto, WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { environment } from '../../../../../environments/environment';
import { UpdateUnitsButtonComponent } from './update-units-button.component';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';

describe('UpdateUnitsButtonComponent', () => {
  let component: UpdateUnitsButtonComponent;
  let fixture: ComponentFixture<UpdateUnitsButtonComponent>;
  let workspaceService: DeepMocked<WorkspaceService>;
  let backendService: DeepMocked<WorkspaceBackendService>;
  let groups: Subject<string[]>;

  beforeEach(async () => {
    groups = new Subject<string[]>();
    workspaceService = createMock<WorkspaceService>({
      selectedWorkspaceId: 1,
      workspaceSettings: { unitGroups: [] } as unknown as WorkspaceSettingsDto
    });
    backendService = createMock<WorkspaceBackendService>({
      getUnitGroups: jest.fn().mockReturnValue(groups),
      getUnitList: jest.fn().mockReturnValue(new Subject<UnitInListDto[]>())
    });
    await TestBed.configureTestingModule({
      imports: [
        TranslateModule.forRoot(),
        MatIconModule,
        MatButtonModule,
        MatTooltipModule,
        MatIconModule
      ],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        },
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: WorkspaceBackendService, useValue: backendService }]
    }).compileComponents();

    fixture = TestBed.createComponent(UpdateUnitsButtonComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // A list arriving after the workspace was left showed there, or led back into it when it was empty (#2480).
  it('should drop the unit list asked for once the button is gone', () => {
    const navigate = jest.spyOn(TestBed.inject(Router), 'navigate');
    component.updateUnitList();

    fixture.destroy();
    groups.next(['A']);

    expect(backendService.getUnitList).not.toHaveBeenCalled();
    expect(workspaceService.resetUnitList).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});

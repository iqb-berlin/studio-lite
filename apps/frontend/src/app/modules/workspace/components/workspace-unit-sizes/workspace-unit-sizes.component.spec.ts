import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { UnitInListDto, UnitValidationDto } from '@studio-lite-lib/api-dto';
import { WorkspaceUnitSizesComponent } from './workspace-unit-sizes.component';
import { WorkspaceService } from '../../services/workspace.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';

describe('WorkspaceUnitSizesComponent', () => {
  let fixture: ComponentFixture<WorkspaceUnitSizesComponent>;
  let validation: Subject<UnitValidationDto | null>;

  const card = (): HTMLElement | null => {
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('[data-cy="workspace-overview-sizes"]');
  };

  beforeEach(async () => {
    validation = new Subject<UnitValidationDto | null>();
    await TestBed.configureTestingModule({
      imports: [WorkspaceUnitSizesComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        {
          provide: WorkspaceService,
          useValue: { units: signal<Record<string, UnitInListDto[]>>({ '': [{ id: 1, key: 'U1' }] }) }
        },
        { provide: AppBackendService, useValue: { getUnitValidation: () => validation } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(WorkspaceUnitSizesComponent);
    fixture.componentRef.setInput('overview', [{
      id: 1, editor: '', player: '', schemer: '', definitionSize: 2048
    }]);
  });

  // sizes by levels nobody set would mislead, as in the unit check (#2229)
  it('should show no card until the levels are read, nor where they could not be', () => {
    expect(card()).toBeNull();

    validation.next(null);

    expect(card()).toBeNull();

    validation.next({ sizeLevels: { mediumFromKb: 1, largeFromKb: 1024, veryLargeFromKb: 5120 } });

    expect(card()).not.toBeNull();
  });
});

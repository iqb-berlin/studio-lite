import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { UnitInListDto, UnitOverviewDto, UnitValidationDto } from '@studio-lite-lib/api-dto';
import { DEFAULT_UNIT_SIZE_LEVELS } from '@studio-lite/shared-code';
import { WorkspaceUnitSizesComponent } from './workspace-unit-sizes.component';
import { WorkspaceService } from '../../services/workspace.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';

const MB = 1024 * 1024;
const sized = (id: number, definitionSize: number | null): UnitOverviewDto => ({
  id, editor: '', player: '', schemer: '', definitionSize
});

describe('WorkspaceUnitSizesComponent', () => {
  let fixture: ComponentFixture<WorkspaceUnitSizesComponent>;
  let validation: Subject<UnitValidationDto | null>;

  const find = (selector: string): HTMLElement[] => {
    fixture.detectChanges();
    return Array.from(fixture.nativeElement.querySelectorAll(selector));
  };

  beforeEach(async () => {
    validation = new Subject<UnitValidationDto | null>();
    await TestBed.configureTestingModule({
      imports: [WorkspaceUnitSizesComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        {
          provide: WorkspaceService,
          useValue: {
            units: signal<Record<string, UnitInListDto[]>>({ '': [{ id: 1, key: 'U1' }, { id: 2, key: 'U2' }] })
          }
        },
        { provide: AppBackendService, useValue: { getUnitValidation: () => validation } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(WorkspaceUnitSizesComponent);
    fixture.componentRef.setInput('overview', [sized(1, 2048), sized(2, null)]);
  });

  // sizes by levels nobody set would mislead, as in the unit check (#2229)
  it('should show no card until the levels are read, nor where they could not be', () => {
    expect(find('[data-cy="workspace-overview-sizes"]')).toEqual([]);

    validation.next(null);

    expect(find('[data-cy="workspace-overview-sizes"]')).toEqual([]);

    validation.next({ sizeLevels: DEFAULT_UNIT_SIZE_LEVELS });

    expect(find('[data-cy="workspace-overview-size-point"]').map(point => point.getAttribute('aria-label')))
      .toEqual(['U1: 2.0 KB']);
  });

  it('should name the very large units below the cloud only where there are some, each a link', () => {
    validation.next({ sizeLevels: DEFAULT_UNIT_SIZE_LEVELS });

    expect(find('[data-cy="workspace-overview-sizes-very-large-units"]')).toEqual([]);

    fixture.componentRef.setInput('overview', [sized(1, 6 * MB), sized(2, 12 * MB)]);
    const [line] = find('[data-cy="workspace-overview-sizes-very-large-units"]');

    expect(line.textContent?.replace(/\s+/g, ' ').trim())
      .toBe('workspace-overview.sizes-very-large-units U2 (12.0 MB), U1 (6.0 MB)');
    expect(Array.from(line.querySelectorAll('a')).map(link => link.getAttribute('href')))
      .toEqual(['/2/properties', '/1/properties']);
  });
});

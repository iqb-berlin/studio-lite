import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { UnitInListDto, UnitOverviewDto, UnitValidationDto } from '@studio-lite-lib/api-dto';
import { DEFAULT_UNIT_SIZE_LEVELS } from '@studio-lite/shared-code';
import { WorkspaceUnitSizesComponent } from './workspace-unit-sizes.component';
import { WorkspaceService } from '../../services/workspace.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { WorkspaceUnitListComponent } from '../workspace-unit-list/workspace-unit-list.component';

const MB = 1024 * 1024;
const sized = (id: number, definitionSize: number | null): UnitOverviewDto => ({
  id, editor: '', player: '', schemer: '', codingNeeded: true, definitionSize, dependenciesToPlay: []
});

describe('WorkspaceUnitSizesComponent', () => {
  let fixture: ComponentFixture<WorkspaceUnitSizesComponent>;
  let validation: Subject<UnitValidationDto | null>;
  let dialog: { open: jest.Mock };

  const find = (selector: string): HTMLElement[] => {
    fixture.detectChanges();
    return Array.from(fixture.nativeElement.querySelectorAll(selector));
  };

  beforeEach(async () => {
    validation = new Subject<UnitValidationDto | null>();
    dialog = { open: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [WorkspaceUnitSizesComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        {
          provide: WorkspaceService,
          useValue: {
            selectedWorkspaceId: 5,
            pinnedTab: signal<string | null>(null),
            units: signal<Record<string, UnitInListDto[]>>({
              '': [{ id: 1, key: 'U1' }, { id: 2, key: 'U2', name: 'Zwei' }]
            })
          }
        },
        { provide: AppBackendService, useValue: { getUnitValidation: () => validation } },
        { provide: MatDialog, useValue: dialog }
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

  it('should offer the very large units in a dialog only where there are some, the largest first', () => {
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('de', { 'workspace-overview': { 'sizes-very-large-title': '{{size}}|{{count}}' } });
    translate.use('de');
    validation.next({ sizeLevels: DEFAULT_UNIT_SIZE_LEVELS });

    expect(find('[data-cy="workspace-overview-sizes-very-large-units"]')).toEqual([]);

    fixture.componentRef.setInput('overview', [sized(1, 6 * MB), sized(2, 12 * MB)]);
    find('[data-cy="workspace-overview-sizes-very-large-units"]')[0].click();

    const { data } = dialog.open.mock.calls[0][1];
    expect(dialog.open.mock.calls[0][0]).toBe(WorkspaceUnitListComponent);
    expect(data.title).toBe('5.0 MB|2');
    expect(data.units.map(({ key, name, size }: { key: string; name?: string; size: string }) => [key, name, size]))
      .toEqual([['U2', 'Zwei', '12.0 MB'], ['U1', undefined, '6.0 MB']]);
  });
});

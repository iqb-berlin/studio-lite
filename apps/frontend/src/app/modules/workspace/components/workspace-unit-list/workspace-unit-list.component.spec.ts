import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { WorkspaceUnitListComponent, WorkspaceUnitListData } from './workspace-unit-list.component';
import { WorkspaceService } from '../../services/workspace.service';

describe('WorkspaceUnitListComponent', () => {
  let fixture: ComponentFixture<WorkspaceUnitListComponent>;

  const create = async (data: WorkspaceUnitListData, pinnedTab: string | null = null): Promise<HTMLElement> => {
    await TestBed.configureTestingModule({
      imports: [WorkspaceUnitListComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close: jest.fn() } },
        { provide: WorkspaceService, useValue: { selectedWorkspaceId: 5, pinnedTab: () => pinnedTab } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(WorkspaceUnitListComponent);
    fixture.detectChanges();
    return fixture.nativeElement;
  };
  const texts = (element: HTMLElement, selector: string) => Array.from(element.querySelectorAll(selector))
    .map(found => found.textContent?.trim());

  it('should link each unit to its properties in the workspace, and show sizes only where there are some', async () => {
    const element = await create({
      title: 'Sehr groß',
      units: [{
        id: 2, key: 'U2', name: 'Zwei', size: '12.0 MB'
      }, { id: 1, key: 'U1', size: '6.0 MB' }]
    });

    expect(texts(element, 'tbody .unit-list-cell')).toEqual(['U2', 'Zwei', '12.0 MB', 'U1', '', '6.0 MB']);
    expect(Array.from(element.querySelectorAll('tbody a')).map(link => link.getAttribute('href')))
      .toEqual(['/a/5/2/properties', '/a/5/1/properties']);
  });

  it('should open a unit with the tab pinned beside the one before', async () => {
    const element = await create({ title: 'Player', units: [{ id: 1, key: 'U1', name: 'Eins' }] }, 'preview');

    expect(element.querySelector('tbody a')?.getAttribute('href')).toBe('/a/5/1/(properties//secondary:preview)');
  });

  // the admin page lists the units of a workspace that is not open; a tab pinned in another workspace stays there
  it('should link into the workspace given rather than the one open, without its pinned tab', async () => {
    const element = await create({
      title: 'Player', units: [{ id: 1, key: 'U1', name: 'Eins' }], workspaceId: 9
    }, 'preview');

    expect(element.querySelector('tbody a')?.getAttribute('href')).toBe('/a/9/1/properties');
  });

  it('should leave out the column of sizes for units that come without', async () => {
    const element = await create({ title: 'Player', units: [{ id: 1, key: 'U1', name: 'Eins' }] });

    expect(texts(element, '.unit-list-head')).toEqual(['workspace.unit-key', 'workspace.unit-name']);
  });
});

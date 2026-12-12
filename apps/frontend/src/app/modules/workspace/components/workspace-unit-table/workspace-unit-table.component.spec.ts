import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { WorkspaceUnitTableComponent } from './workspace-unit-table.component';
import { UnitTableColumn, UnitTableRow } from '../../models/unit-table.interface';

@Component({
  template: `
    <studio-lite-workspace-unit-table [columns]="columns()" [rows]="rows">
      <ng-template let-column><span class="head">{{ column.key }}</span></ng-template>
    </studio-lite-workspace-unit-table>`,
  imports: [WorkspaceUnitTableComponent]
})
class HostComponent {
  readonly columns = signal<UnitTableColumn[]>([{ key: 'a', tone: 'notice' }, { key: 'b', tone: 'plain' }]);
  readonly rows: UnitTableRow[] = [{
    group: '',
    cells: [[{ id: 1, key: 'U1', detail: '6.1 MB' }, { id: 2, key: 'U2' }], [{ id: 3, key: 'U3' }]]
  }];
}

describe('WorkspaceUnitTableComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  const element = (): HTMLElement => {
    fixture.detectChanges();
    return fixture.nativeElement;
  };
  const texts = (selector: string) => Array.from<HTMLElement>(element().querySelectorAll(selector))
    .map(found => found.textContent?.replace(/\s+/g, ' ').trim());
  const count = () => element().querySelector<HTMLButtonElement>('[data-cy="workspace-overview-unit-count"]');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent, TranslateModule.forRoot()],
      providers: [provideRouter([])]
    }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
  });

  it('should draw the heads the card gives, and list the units behind a number until it is clicked again', () => {
    expect(texts('.head')).toEqual(['a', 'b']);

    count()?.click();

    expect(texts('[data-cy="workspace-overview-unit-list"] .unit-table-unit')).toEqual(['U1 · 6.1 MB', 'U2']);
    expect(element().querySelector('[data-cy="workspace-overview-unit-list"] a')?.getAttribute('href'))
      .toBe('/1/properties');

    count()?.click();

    expect(element().querySelector('[data-cy="workspace-overview-unit-list"]')).toBeNull();
  });

  // as when the module card switches from the players to the editors
  it('should hide the units listed once the columns change', () => {
    count()?.click();
    fixture.componentInstance.columns.set([{ key: 'a', tone: 'notice' }, { key: 'b', tone: 'plain' }]);

    expect(element().querySelector('[data-cy="workspace-overview-unit-list"]')).toBeNull();
  });
});

import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { WorkspaceUnitTableComponent } from './workspace-unit-table.component';
import { UnitTableCell, UnitTableColumn, UnitTableRow } from '../../models/unit-table.interface';

@Component({
  template: `
    <studio-lite-workspace-unit-table [columns]="columns()" [rows]="rows" (showUnits)="shown = $event">
      <ng-template let-column><span class="head">{{ column.key }}</span></ng-template>
    </studio-lite-workspace-unit-table>`,
  imports: [WorkspaceUnitTableComponent]
})
class HostComponent {
  readonly columns = signal<UnitTableColumn[]>([{ key: 'a', tone: 'warning' }, { key: 'b', tone: 'plain' }]);
  readonly rows: UnitTableRow[] = [{
    group: '',
    cells: [[{ id: 1, key: 'U1' }, { id: 2, key: 'U2' }], [{ id: 3, key: 'U3' }]]
  }];

  shown: UnitTableCell | null = null;
}

describe('WorkspaceUnitTableComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  const element = (): HTMLElement => {
    fixture.detectChanges();
    return fixture.nativeElement;
  };
  const texts = (selector: string) => Array.from<HTMLElement>(element().querySelectorAll(selector))
    .map(found => found.textContent?.replace(/\s+/g, ' ').trim());

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent, TranslateModule.forRoot()]
    }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
  });

  it('should draw the heads the card gives, and hand it the units behind a number clicked', () => {
    expect(texts('.head')).toEqual(['a', 'b']);

    element().querySelectorAll<HTMLButtonElement>('[data-cy="workspace-overview-unit-count"]')[1].click();

    expect(fixture.componentInstance.shown).toEqual({ group: '', column: 1, units: [{ id: 3, key: 'U3' }] });
  });
});

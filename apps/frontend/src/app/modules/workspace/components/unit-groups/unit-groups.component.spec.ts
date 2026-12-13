import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { environment } from '../../../../../environments/environment';
import { UnitGroupsComponent } from './unit-groups.component';
import { UpdateUnitsButtonComponent } from '../update-units-button/update-units-button.component';

@Component({ selector: 'studio-lite-update-units-button', template: '', standalone: true })
class MockUpdateUnitsButtonComponent {}

describe('UnitGroupsComponent', () => {
  let component: UnitGroupsComponent;
  let fixture: ComponentFixture<UnitGroupsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        UnitGroupsComponent,
        TranslateModule.forRoot()
      ],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        }]
    })
      .overrideComponent(UnitGroupsComponent, {
        remove: { imports: [UpdateUnitsButtonComponent] },
        add: { imports: [MockUpdateUnitsButtonComponent] }
      })
      .compileComponents();

    fixture = TestBed.createComponent(UnitGroupsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // The line stands without a group as well, for loading the list anew; while a workspace opens, its list is
  // empty too, so the count waits for a group (#2382).
  it('offers loading the list anew without a group, and shows neither the count nor the arrow', () => {
    component.numberOfGroups = 0;
    component.expandedGroups = 0;
    component.groupsInfo = '0 workspace.group | 0 workspace.unit';
    fixture.detectChanges();

    const line: HTMLElement = fixture.nativeElement.querySelector('[data-cy="unit-groups-info"]');
    expect(line.querySelector('studio-lite-update-units-button')).not.toBeNull();
    expect(line.textContent?.trim()).toBe('');
    expect(line.querySelector('button')).toBeNull();
  });

  // Both buttons were announced as expanding the groups (#2231).
  it('expands all groups when expand button is clicked', () => {
    component.numberOfGroups = 2;
    component.expandedGroups = 0;
    component.groupsInfo = '2 groups | 4 units';
    fixture.detectChanges();

    jest.spyOn(component.expandAll, 'next');

    const button: HTMLButtonElement | null = fixture.nativeElement.querySelector('button');
    expect(button?.getAttribute('aria-label')).toBe('accordion.expand-all');
    button?.click();

    expect(component.expandedGroups).toBe(2);
    expect(component.expandAll.next).toHaveBeenCalledWith(true);
  });

  it('collapses all groups when collapse button is clicked', () => {
    component.numberOfGroups = 2;
    component.expandedGroups = 2;
    component.groupsInfo = '2 groups | 4 units';
    fixture.detectChanges();

    jest.spyOn(component.expandAll, 'next');

    const button: HTMLButtonElement | null = fixture.nativeElement.querySelector('button');
    expect(button?.getAttribute('aria-label')).toBe('accordion.collapse-all');
    button?.click();

    expect(component.expandedGroups).toBe(0);
    expect(component.expandAll.next).toHaveBeenCalledWith(false);
  });
});

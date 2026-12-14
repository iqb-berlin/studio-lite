import {
  ComponentFixture, fakeAsync, TestBed, tick
} from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  ActivatedRoute, provideRouter, Router
} from '@angular/router';
import { MatTabsModule } from '@angular/material/tabs';
import { TranslateModule } from '@ngx-translate/core';
import { BehaviorSubject } from 'rxjs';
import { createMock } from '@golevelup/ts-jest';
import { UnitDataAreaComponent } from './unit-data-area.component';
import { WorkspaceService } from '../../services/workspace.service';
import { environment } from '../../../../../environments/environment';

describe('UnitDataAreaComponent', () => {
  let component: UnitDataAreaComponent;
  let fixture: ComponentFixture<UnitDataAreaComponent>;
  let router: Router;
  let selectedUnit$: BehaviorSubject<number>;

  beforeEach(async () => {
    selectedUnit$ = new BehaviorSubject<number>(0);

    await TestBed.configureTestingModule({
      imports: [
        MatTabsModule,
        TranslateModule.forRoot()
      ],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: WorkspaceService,
          useValue: { selectedUnit$ }
        },
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        }]
    }).compileComponents();

    router = TestBed.inject(Router);
    jest.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(UnitDataAreaComponent);
    component = fixture.componentInstance;
    component.secondaryRoutingOutlet = 'secondary';
    fixture.detectChanges();
  });

  // Its place among the tabs shown pointed at the tab before it once a tab was hidden (#2518)
  it('should report the name of the tab that becomes active, and nothing for the one left', fakeAsync(() => {
    const emitSpy = jest.spyOn(component.selectedTabChange, 'emit');

    component.onActiveRouterLinkChange(false, 'editor');
    component.onActiveRouterLinkChange(true, 'preview');
    tick();

    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenCalledWith('preview');
  }));

  it('should pin a tab beside the tab bar\'s own route without a route to lead from', () => {
    component.secondaryRoutingOutlet = 'side';
    component.togglePinnedTab(['tab']);

    expect(router.navigate).toHaveBeenCalledWith(
      [{ outlets: { side: ['tab'] } }],
      { relativeTo: TestBed.inject(ActivatedRoute) }
    );
  });

  // the pinned tab is a child of the unit's route, not of the workspace's
  it('should pin a tab beside the route the tabs lead from', () => {
    const unitRoute = createMock<ActivatedRoute>();
    component.linkBase = unitRoute;

    component.togglePinnedTab(['preview']);

    expect(router.navigate).toHaveBeenCalledWith(
      [{ outlets: { secondary: ['preview'] } }],
      { relativeTo: unitRoute }
    );
  });

  // the workspace's own tabs show while no unit is open
  it.each([
    [true, 'true'],
    [false, 'false']
  ])('should offer the tabs while no unit is open only when they are no unit\'s: unit tabs %s, disabled %s',
    (unitTabs, disabled) => {
      fixture.componentRef.setInput('navTabs', [{ name: 'overview', duplicable: false }]);
      fixture.componentRef.setInput('unitTabs', unitTabs);
      fixture.detectChanges();

      const tab: HTMLElement = fixture.nativeElement.querySelector('[data-cy="workspace-routes-overview"]');
      expect(tab.getAttribute('aria-disabled')).toBe(disabled);
    });
});

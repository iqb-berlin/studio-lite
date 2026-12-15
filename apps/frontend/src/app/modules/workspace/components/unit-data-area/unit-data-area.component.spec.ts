import {
  ComponentFixture, fakeAsync, TestBed, tick
} from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  ActivatedRoute, provideRouter, Router
} from '@angular/router';
import { MatTabsModule } from '@angular/material/tabs';
import { UnitDataAreaComponent } from './unit-data-area.component';
import { environment } from '../../../../../environments/environment';

describe('UnitDataAreaComponent', () => {
  let component: UnitDataAreaComponent;
  let fixture: ComponentFixture<UnitDataAreaComponent>;
  let routerMock: Router;
  let routeMock: ActivatedRoute;

  beforeEach(async () => {
    routerMock = {
      navigate: jest.fn()
    } as unknown as Router;
    routeMock = { snapshot: {} } as ActivatedRoute;

    await TestBed.configureTestingModule({
      imports: [
        MatTabsModule
      ],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: Router,
          useValue: routerMock
        },
        {
          provide: ActivatedRoute,
          useValue: routeMock
        },
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        }]
    }).compileComponents();

    fixture = TestBed.createComponent(UnitDataAreaComponent);
    component = fixture.componentInstance;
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

  it('should navigate when toggling pinned tab', () => {
    component.secondaryRoutingOutlet = 'side';
    component.togglePinnedTab(['tab']);

    expect(routerMock.navigate).toHaveBeenCalledWith(
      [{ outlets: { side: ['tab'] } }],
      { relativeTo: routeMock }
    );
  });
});

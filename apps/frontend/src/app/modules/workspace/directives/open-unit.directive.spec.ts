import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { OpenUnitDirective } from './open-unit.directive';
import { SelectUnitDirective } from './select-unit.directive';
import { WorkspaceService } from '../services/workspace.service';
import { WorkspaceBackendService } from '../services/workspace-backend.service';

@Component({
  template: '<button type="button" [studioLiteOpenUnit]="7" [navLinks]="navLinks" [selectedRouterLink]="1"></button>',
  imports: [OpenUnitDirective]
})
class HostComponent {
  navLinks = ['properties', 'editor'];
}

describe('OpenUnitDirective', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideRouter([]),
        { provide: WorkspaceService, useValue: {} },
        { provide: WorkspaceBackendService, useValue: {} }
      ]
    });
  });

  // the unit opens as from the list, whose way to a unit is tested with SelectUnitDirective
  it('should open the unit named when its element is clicked', () => {
    const selectUnit = jest.spyOn(SelectUnitDirective.prototype, 'selectUnit').mockResolvedValue(true);
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('button').click();

    expect(selectUnit).toHaveBeenCalledWith(7);
    selectUnit.mockRestore();
  });
});

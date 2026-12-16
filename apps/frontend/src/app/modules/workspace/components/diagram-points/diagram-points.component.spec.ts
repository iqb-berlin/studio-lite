import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DiagramPointsComponent } from './diagram-points.component';

describe('DiagramPointsComponent', () => {
  it('should link each point to its unit, and name it', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(DiagramPointsComponent);
    fixture.componentRef.setInput('workspaceId', 5);
    fixture.componentRef.setInput('diagram', {
      width: 100,
      height: 100,
      xTicks: [],
      yTicks: [],
      xLines: [],
      yLines: [],
      xBand: 64,
      yBand: 64,
      leftOut: 0,
      points: [{
        id: 0, unitId: 7, label: 'U7: ja, nein', left: 30, top: 40
      }]
    });
    fixture.detectChanges();
    const point: HTMLAnchorElement = fixture.nativeElement.querySelector('[data-cy="diagram-point"]');

    expect(point.getAttribute('href')).toBe('/a/5/7/properties');
    expect(point.getAttribute('aria-label')).toBe('U7: ja, nein');
    expect([point.style.left, point.style.top]).toEqual(['30px', '40px']);
  });
});

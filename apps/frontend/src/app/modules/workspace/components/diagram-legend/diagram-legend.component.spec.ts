import { TestBed } from '@angular/core/testing';
import { DiagramLegendComponent } from './diagram-legend.component';

describe('DiagramLegendComponent', () => {
  it('should create', () => {
    const fixture = TestBed.createComponent(DiagramLegendComponent);
    fixture.componentRef.setInput('entries', []);
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
  });
});

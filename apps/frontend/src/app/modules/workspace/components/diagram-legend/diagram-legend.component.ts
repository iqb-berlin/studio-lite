import { Component, input } from '@angular/core';
import { DiagramLegendEntry } from '../../utils/diagram-colors.utils';

/** What the colours of a diagram stand for. */
@Component({
  selector: 'studio-lite-diagram-legend',
  templateUrl: './diagram-legend.component.html',
  styleUrls: ['./diagram-legend.component.scss']
})
export class DiagramLegendComponent {
  readonly name = input('');
  readonly entries = input.required<DiagramLegendEntry[]>();
}

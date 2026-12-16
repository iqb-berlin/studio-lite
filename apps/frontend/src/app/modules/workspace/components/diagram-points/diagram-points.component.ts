import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DiagramPoints } from '../../utils/diagram-points.utils';
import { UnitLinkPipe } from '../../pipes/unit-link.pipe';

/** A point for each unit or item, at its values on both axes; each is a link to the unit. */
@Component({
  selector: 'studio-lite-diagram-points',
  templateUrl: './diagram-points.component.html',
  styleUrls: ['./diagram-points.component.scss'],
  imports: [RouterLink, UnitLinkPipe]
})
export class DiagramPointsComponent {
  readonly diagram = input.required<DiagramPoints>();
  readonly xName = input('');
  readonly yName = input('');
  readonly workspaceId = input.required<number>();
  readonly pinnedTab = input<string | null>(null);
}

import { Pipe, PipeTransform } from '@angular/core';

/**
 * The router link to a unit's properties, with the tab pinned beside them coming back, as a click in the unit list
 * has it. Without it, a link from the overview opened the unit unpinned, and the tab pinned last was lost for the
 * next unit as well. Written as a pipe because the link is an array, new on every change-detection cycle in a
 * template.
 */
@Pipe({
  name: 'unitLink',
  standalone: true
})
export class UnitLinkPipe implements PipeTransform {
  // eslint-disable-next-line class-methods-use-this
  transform(unitId: number, workspaceId: number, pinnedTab: string | null): unknown[] {
    const unit = ['/a', workspaceId, unitId];
    return pinnedTab ?
      [...unit, { outlets: { primary: ['properties'], secondary: [pinnedTab] } }] :
      [...unit, 'properties'];
  }
}

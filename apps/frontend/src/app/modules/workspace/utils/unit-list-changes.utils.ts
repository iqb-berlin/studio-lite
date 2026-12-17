import { computed } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { UnitInListDto } from '@studio-lite-lib/api-dto';
import { filter, Observable, skip } from 'rxjs';
import { WorkspaceService } from '../services/workspace.service';

/**
 * The units of the workspace each time their list is loaded anew -- by an import, a deletion, the button above the
 * list -- for a page that stays open meanwhile. The list there is as the page opens is left out, or the first one
 * where it is still on its way: the page has just asked for its own data. A list that could not be loaded is told of
 * neither, but the next one is, as the page's own data may be missing as well. Called where `inject` may be.
 */
export function unitListChanges(workspaceService: WorkspaceService): Observable<UnitInListDto[]> {
  const answer = computed(() => (workspaceService.unitListFailed() ? 'failed' : workspaceService.currentUnits()));
  return toObservable(answer).pipe(
    filter(units => units !== null),
    skip(1),
    filter(units => units !== 'failed')
  );
}

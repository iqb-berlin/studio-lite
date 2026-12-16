import { Injectable, signal } from '@angular/core';
import { Params } from '@angular/router';

/**
 * What the metadata report of each workspace showed last: the view and the fields of its diagram, as the address
 * has them. It is kept until the studio is loaded anew.
 */
@Injectable({
  providedIn: 'root'
})
export class ReportViewService {
  private readonly lastViews = signal<Record<number, Params>>({});

  lastView(workspaceId: number): Params | undefined {
    return this.lastViews()[workspaceId];
  }

  remember(workspaceId: number, view: Params): void {
    this.lastViews.update(views => ({ ...views, [workspaceId]: view }));
  }
}

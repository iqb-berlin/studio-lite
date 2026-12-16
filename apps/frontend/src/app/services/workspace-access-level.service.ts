import { Injectable, signal } from '@angular/core';
import { AccessLevel } from '@studio-lite/shared-code';

/**
 * The user's access level in the workspace open last, for what is on every page (#2524): the help button in the header
 * opens the workspace's chapter at the section for the role. The workspace notes the level here, as its own services
 * are loaded only with the workspace.
 */
@Injectable({
  providedIn: 'root'
})
export class WorkspaceAccessLevelService {
  private readonly level = signal(AccessLevel.Guest);
  /** `Guest` until a workspace notes the level */
  readonly accessLevel = this.level.asReadonly();

  note(level: AccessLevel): void {
    this.level.set(level);
  }
}

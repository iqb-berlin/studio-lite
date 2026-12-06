import { keyInWorkspace } from './unit-key';

/**
 * Lets the units of one request that share a key in a workspace, in any spelling, take their turns one after
 * the other, in the order they ask for them (#2335). At the same time, two units with the same key would each
 * find it free. One after the other, the next finds the key taken by the one before it -- or still free, if
 * that one failed. {@link ClaimedKeys} refuses the next one even then.
 */
export class KeyTurns {
  private readonly lastTurns = new Map<string, Promise<unknown>>();

  /** Does `work` once every unit before it with the key in the workspace is done, whether it succeeded or not. */
  inTurn<T>(workspaceId: number, key: string, work: () => Promise<T>): Promise<T> {
    const claim = keyInWorkspace(workspaceId, key);
    const turn = (this.lastTurns.get(claim) ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => work());
    this.lastTurns.set(claim, turn);
    return turn;
  }
}

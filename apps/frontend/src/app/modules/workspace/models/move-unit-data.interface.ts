export interface MoveUnitData {
  title: string,
  subtitle?: string,
  commentsOption: boolean,
  buttonLabel: string,
  currentWorkspaceId: number,
  /** Whether a unit another session edits cannot be selected: the server does not move it (#2387). */
  excludeLocked?: boolean
}

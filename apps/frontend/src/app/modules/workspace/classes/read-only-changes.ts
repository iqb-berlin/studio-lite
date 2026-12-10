/**
 * Whether what a module reports of a unit only read is a change someone made in it, to be told about (#2443). The
 * studio takes no change of a unit only read, and an editor without a reading mode of its own lets the user work
 * on regardless: the work is lost once editing starts, as the editor is started anew for it.
 *
 * A report counts only after input in the module since it was started. Before that, the module reports what it
 * made of the unit itself -- Aspect reports a unit it converted from an older format, or whose references it
 * repaired, as it loads it --, and later reports are measured against that. A report that only repeats it is no
 * change. A module that takes no input in reading mode never counts, as nothing can be lost in it.
 *
 * Told once per start of the module: whoever closes the notice and goes on is told again only once the unit is
 * opened anew.
 */
export class ReadOnlyChanges {
  private basis = '';
  private inputsAtStart = 0;
  private told = false;

  /**
   * The module is started on the unit as sent to it, with the inputs counted in its frame so far.
   * @param sent What the module is started with: the definition or the scheme.
   */
  restart(sent: string, inputs: number): void {
    this.basis = sent;
    this.inputsAtStart = inputs;
    this.told = false;
  }

  /**
   * Whether the report is a change to tell about: the first one after input that differs from the basis.
   * @param reported What the module reports; null for a report that says only that the unit changed, as an editor of
   *   Verona 1 does.
   * @param inputs The inputs counted in the module's frame so far.
   */
  isChange(reported: string | null, inputs: number): boolean {
    if (inputs <= this.inputsAtStart) {
      if (reported !== null) this.basis = reported;
      return false;
    }
    if (this.told || reported === this.basis) return false;
    this.told = true;
    return true;
  }
}

/**
 * At most a fixed number of uploads at a time: whoever asks for a slot when none is free waits, and the
 * slots go out in the order they were asked for. Each slot comes with the function that gives it back;
 * calling that twice frees it once.
 */
export class UploadSlots {
  private free: number;
  private readonly waiting: Array<() => void> = [];

  constructor(size: number) {
    this.free = size;
  }

  take(): Promise<() => void> {
    return new Promise(resolve => {
      const handOut = () => resolve(this.giveBackOnce());
      if (this.free > 0) {
        this.free -= 1;
        handOut();
      } else {
        this.waiting.push(handOut);
      }
    });
  }

  private giveBackOnce(): () => void {
    let given = false;
    return () => {
      if (given) return;
      given = true;
      const next = this.waiting.shift();
      if (next) {
        next();
      } else {
        this.free += 1;
      }
    };
  }
}

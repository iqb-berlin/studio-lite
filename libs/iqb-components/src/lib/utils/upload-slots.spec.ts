import { fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { UploadSlots } from './upload-slots';

describe('UploadSlots', () => {
  // Asks for a slot, notes in the log when it gets one and keeps the function that gives it back
  const ask = (slots: UploadSlots, name: string, log: string[], giveBacks: Map<string, () => void>) => {
    slots.take().then(giveBack => {
      log.push(name);
      giveBacks.set(name, giveBack);
    });
  };

  it('should hand out at most its number of slots and the next one in the order asked for', fakeAsync(() => {
    const slots = new UploadSlots(2);
    const log: string[] = [];
    const giveBacks = new Map<string, () => void>();

    ['first', 'second', 'third', 'fourth'].forEach(name => ask(slots, name, log, giveBacks));
    flushMicrotasks();
    expect(log).toEqual(['first', 'second']);

    giveBacks.get('second')?.();
    flushMicrotasks();
    expect(log).toEqual(['first', 'second', 'third']);
  }));

  it('should free a slot only once when it is given back twice', fakeAsync(() => {
    const slots = new UploadSlots(1);
    const log: string[] = [];
    const giveBacks = new Map<string, () => void>();

    ['first', 'second', 'third'].forEach(name => ask(slots, name, log, giveBacks));
    flushMicrotasks();
    giveBacks.get('first')?.();
    giveBacks.get('first')?.();
    flushMicrotasks();

    expect(log).toEqual(['first', 'second']);
  }));
});

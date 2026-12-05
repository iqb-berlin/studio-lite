import { readFileSync } from 'fs';
import { join } from 'path';
import { HttpErrorTextKeyPipe } from './http-error-text-key.pipe';

describe('HttpErrorTextKeyPipe', () => {
  const pipe = new HttpErrorTextKeyPipe();
  const texts: Record<string, string> = JSON.parse(
    readFileSync(join(__dirname, '../../assets/i18n/de.json'), 'utf8')
  )['app-http-error'];
  const statusesWithText = Object.keys(texts)
    .filter(key => /^\d+$/.test(key))
    .map(Number);

  // A text added for a status is shown only once the pipe knows the status as well
  it.each(statusesWithText)('should give %i its own text', status => {
    expect(pipe.transform(status)).toBe(`app-http-error.${status}`);
  });

  it.each([
    [406, 'app-http-error.request'],
    [413, 'app-http-error.request'],
    [429, 'app-http-error.request'],
    [502, 'app-http-error.server'],
    [503, 'app-http-error.server'],
    [200, 'app-http-error.server']
  ])('should give %i without a text of its own the general text %s (#2319)', (status, key) => {
    expect(pipe.transform(status)).toBe(key);
  });

  it('should name a text for every status, so that the box never shows a key (#2319)', () => {
    const keysWithoutText = Array.from({ length: 1000 }, (_, status) => pipe.transform(status))
      .filter(key => !texts[key.replace('app-http-error.', '')]);

    expect(keysWithoutText).toEqual([]);
  });
});

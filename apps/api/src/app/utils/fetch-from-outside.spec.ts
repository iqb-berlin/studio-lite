import { HttpService } from '@nestjs/axios';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import {
  defer, NEVER, Observable, of, throwError
} from 'rxjs';
import {
  FETCH_RETRY_DELAY_MS, FETCH_TIMEOUT_MS, fetchFromOutside
} from './fetch-from-outside';

/**
 * Answers each attempt as `perAttempt` says. `retry` subscribes again to the observable `http.get` returned rather
 * than calling `http.get` again, so the attempts are counted per subscription. Returns the count so far.
 */
const answerAttempts = (
  http: DeepMocked<HttpService>,
  perAttempt: (attempt: number) => Observable<unknown>
): (() => number) => {
  let attempts = 0;
  http.get.mockReturnValue(
    defer(() => {
      attempts += 1;
      return perAttempt(attempts);
    }) as unknown as ReturnType<HttpService['get']>
  );
  return () => attempts;
};

describe('fetchFromOutside', () => {
  let http: DeepMocked<HttpService>;

  beforeEach(() => {
    jest.useFakeTimers();
    http = createMock<HttpService>();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should give up an attempt that does not answer and take the answer of the next (#2426)', async () => {
    const attempts = answerAttempts(http, attempt => (attempt === 1 ? NEVER : of({ data: 'profile' })));

    const result = fetchFromOutside<string>(http, 'https://example.org/p/');
    await jest.advanceTimersByTimeAsync(FETCH_TIMEOUT_MS + FETCH_RETRY_DELAY_MS);

    await expect(result).resolves.toBe('profile');
    expect(attempts()).toBe(2);
  });

  it('should answer null once three attempts have not answered (#2426)', async () => {
    const attempts = answerAttempts(http, () => NEVER);

    const result = fetchFromOutside<string>(http, 'https://example.org/p/');
    await jest.advanceTimersByTimeAsync(3 * FETCH_TIMEOUT_MS + 2 * FETCH_RETRY_DELAY_MS);

    await expect(result).resolves.toBeNull();
    expect(attempts()).toBe(3);
  });

  it('should try a failed attempt again', async () => {
    const attempts = answerAttempts(http, attempt => (
      attempt === 1 ? throwError(() => ({ message: 'socket hang up' })) : of({ data: 'profile' })
    ));

    const result = fetchFromOutside<string>(http, 'https://example.org/p/');
    await jest.advanceTimersByTimeAsync(FETCH_RETRY_DELAY_MS);

    await expect(result).resolves.toBe('profile');
    expect(attempts()).toBe(2);
  });
});

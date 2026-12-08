import { Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import {
  catchError, firstValueFrom, map, of, retry, timeout
} from 'rxjs';

/**
 * How long one attempt may take. A profile or vocabulary normally arrives within 0.4 s, redirect included; in the
 * CI one fetch from skohub.io in twenty hung for 8 to 34 s, while the next attempt took a tenth of a second
 * (#2426). Without a limit such a fetch never failed, so it was never tried again, and the request waited with it.
 */
export const FETCH_TIMEOUT_MS = 3000;
// The vocabulary hosts answer a burst of parallel requests with an occasional connection reset. One lost
// vocabulary costs the caller the whole profile, so a failed or hanging attempt is worth a second and third try.
export const FETCH_RETRIES = 2;
export const FETCH_RETRY_DELAY_MS = 300;

const logger = new Logger('FetchFromOutside');

/**
 * Fetches a document the studio does not hold itself -- a metadata profile, a vocabulary, the profile registry.
 * An attempt that fails or has not answered after {@link FETCH_TIMEOUT_MS} is given up and tried again; after the
 * last one the answer is `null` and a warning goes to the log. Giving up an attempt aborts its request.
 */
export function fetchFromOutside<T>(http: HttpService, url: string): Promise<T | null> {
  return firstValueFrom(
    http.get<T>(url)
      .pipe(
        timeout(FETCH_TIMEOUT_MS),
        retry({ count: FETCH_RETRIES, delay: FETCH_RETRY_DELAY_MS }),
        map(result => result.data),
        catchError(error => {
          logger.warn(`Could not load ${url}: ${error?.message ?? error}`);
          return of(null);
        })
      )
  );
}

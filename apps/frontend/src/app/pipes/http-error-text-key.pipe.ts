import { Pipe, PipeTransform } from '@angular/core';

// The statuses with a text of their own under `app-http-error` in the translation files.
const STATUSES_WITH_TEXT = [0, 999, 400, 401, 403, 404, 409, 410, 415, 422, 500, 504, 520, 521];

/**
 * The key of the text the error box shows for a status. A status without a text of its own gets the
 * general one of its kind: one for a request the server turned away (4xx), one for anything else --
 * an error of the server or of a proxy in front of it, or an answer that could not be read. Put
 * together from the status alone, the key of such a status was shown as it was, e.g.
 * "app-http-error.406" (#2319).
 */
export function httpErrorTextKey(status: number): string {
  if (STATUSES_WITH_TEXT.includes(status)) return `app-http-error.${status}`;
  return status >= 400 && status < 500 ? 'app-http-error.request' : 'app-http-error.server';
}

@Pipe({
  name: 'httpErrorTextKey',
  standalone: true
})
export class HttpErrorTextKeyPipe implements PipeTransform {
  // eslint-disable-next-line class-methods-use-this
  transform(status: number): string {
    return httpErrorTextKey(status);
  }
}

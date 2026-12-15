import { inject } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';

/**
 * Whether the component asking is shown in a dialog, as the workspace menu opens its pages, rather than as a
 * tab of the workspace. Called where `inject` may be, in a constructor or a field's initializer.
 */
export function injectInDialog(): boolean {
  return !!inject(MatDialogRef, { optional: true });
}

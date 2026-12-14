import { Injectable } from '@angular/core';
import { format } from 'date-fns';
import { saveAs } from 'file-saver-es';
import { finalize } from 'rxjs';
import { UnitDownloadSettingsDto } from '@studio-lite-lib/api-dto';
import { WorkspaceBackendService } from './workspace-backend.service';
import { AppService } from '../../../services/app.service';

/**
 * Downloads the units chosen in the export dialog as one archive and saves it, showing the progress meanwhile.
 *
 * Held by the app, not by the menu that starts it: the spinner leaves the page usable, and opening a unit from the
 * workspace builds the menu anew. The download goes on, and the file is saved wherever the user is (#2480).
 */
@Injectable({
  providedIn: 'root'
})
export class UnitDownloadService {
  /** The downloads under way: the spinner stays until the last of them ends. */
  private running = 0;

  constructor(
    private backendService: WorkspaceBackendService,
    private appService: AppService
  ) {}

  download(workspaceId: number, settings: UnitDownloadSettingsDto): void {
    this.running += 1;
    this.appService.dataLoading = true;
    this.backendService.downloadUnits(workspaceId, settings)
      .pipe(
        // saved, failed (-1) or cancelled: after a failure the spinner turned on for good (#1994)
        finalize(() => {
          this.running -= 1;
          this.appService.dataLoading = this.running > 0;
        })
      )
      .subscribe(b => {
        if (typeof b === 'number') {
          // the progress of one download; that of several would take turns
          if (b > 0 && this.running === 1) this.appService.dataLoading = b;
        } else if (b) {
          const thisMoment = format(new Date(), 'yyyy-MM-dd');
          saveAs(b, `${thisMoment} studio unit download.zip`);
        }
      });
  }
}

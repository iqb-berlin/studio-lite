import { Injectable } from '@angular/core';
import { format } from 'date-fns';
import { saveAs } from 'file-saver-es';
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
  constructor(
    private backendService: WorkspaceBackendService,
    private appService: AppService
  ) {}

  download(workspaceId: number, settings: UnitDownloadSettingsDto): void {
    this.appService.dataLoading = true;
    this.backendService.downloadUnits(workspaceId, settings).subscribe(b => {
      if (b) {
        if (typeof b === 'number') {
          // -1: the download failed, and the spinner turned on for good (#1994)
          this.appService.dataLoading = b < 0 ? false : b;
        } else {
          const thisMoment = format(new Date(), 'yyyy-MM-dd');
          saveAs(b, `${thisMoment} studio unit download.zip`);
          this.appService.dataLoading = false;
        }
      }
    });
  }
}

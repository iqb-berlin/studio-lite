import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { saveAs } from 'file-saver-es';
import { UnitDownloadSettingsDto } from '@studio-lite-lib/api-dto';
import { UnitDownloadService } from './unit-download.service';
import { WorkspaceBackendService } from './workspace-backend.service';
import { AppService } from '../../../services/app.service';

jest.mock('file-saver-es', () => ({ saveAs: jest.fn() }));

describe('UnitDownloadService', () => {
  let service: UnitDownloadService;
  let backendService: DeepMocked<WorkspaceBackendService>;
  let appService: { dataLoading: boolean | number };
  const settings = { unitIdList: [1], exportFormat: 'xml' } as UnitDownloadSettingsDto;

  beforeEach(() => {
    backendService = createMock<WorkspaceBackendService>();
    // a plain object, which reads the value set last: a mocked one would keep the first value read
    appService = { dataLoading: false };
    TestBed.configureTestingModule({
      providers: [
        { provide: WorkspaceBackendService, useValue: backendService },
        { provide: AppService, useValue: appService }
      ]
    });
    service = TestBed.inject(UnitDownloadService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should save the archive under the date of the day and end the loading indicator', () => {
    const archive = new Blob(['zip']);
    backendService.downloadUnits.mockReturnValue(of(archive));

    service.download(5, settings);

    expect(backendService.downloadUnits).toHaveBeenCalledWith(5, settings);
    expect(saveAs).toHaveBeenCalledWith(archive, expect.stringMatching(/^\d{4}-\d\d-\d\d studio unit download\.zip$/));
    expect(appService.dataLoading).toBe(false);
  });

  it('should show the progress of the download', () => {
    const download = new Subject<number | Blob | null>();
    backendService.downloadUnits.mockReturnValue(download);

    service.download(5, settings);
    expect(appService.dataLoading).toBe(true);
    download.next(40);

    expect(appService.dataLoading).toBe(40);
    expect(saveAs).not.toHaveBeenCalled();
  });

  // A second export can start from the menu built anew while the first still runs (#2480).
  it('should keep the loading indicator, without the progress of either, until the last of two downloads ends', () => {
    const first = new Subject<number | Blob | null>();
    const second = new Subject<number | Blob | null>();
    backendService.downloadUnits.mockReturnValueOnce(first).mockReturnValueOnce(second);

    service.download(5, settings);
    service.download(5, settings);
    first.next(40);
    expect(appService.dataLoading).toBe(true);
    first.next(new Blob(['zip']));
    first.complete();
    expect(appService.dataLoading).toBe(true);

    second.next(-1);
    second.complete();
    expect(appService.dataLoading).toBe(false);
    expect(saveAs).toHaveBeenCalledTimes(1);
  });

  // After a failed download the spinner turned on for good (#1994).
  it('should end the loading indicator when the download fails', () => {
    backendService.downloadUnits.mockReturnValue(of(-1));

    service.download(5, settings);

    expect(appService.dataLoading).toBe(false);
    expect(saveAs).not.toHaveBeenCalled();
  });
});

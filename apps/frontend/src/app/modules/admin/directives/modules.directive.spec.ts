import { fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { ConfirmDialogComponent } from '@studio-lite-lib/iqb-components';
import { VeronaModuleMetadataDto } from '@studio-lite-lib/api-dto';
import { AppService } from '../../../services/app.service';
import { ModuleService } from '../../../services/module.service';
import { BackendService } from '../services/backend.service';
import { VeronaModuleClass } from '../../../models/verona-module.class';
import { ModulesDirective } from './modules.directive';
import { ModuleHelpDialogComponent } from '../components/module-help-dialog/module-help-dialog.component';

class TestModulesDirective extends ModulesDirective {
  loadModuleListSpy = jest.fn();
  listed: VeronaModuleClass[] = [];
  listLoaded = true;
  protected readonly pageTitleKey = 'modules.title';
  protected readonly uploadPath = 'verona-modules?type=editor&type=player&type=schemer';

  constructor(
    serverUrl: string,
    appService: AppService,
    moduleService: ModuleService,
    backendService: BackendService,
    dialog: MatDialog,
    snackBar: MatSnackBar,
    translateService: TranslateService
  ) {
    super(serverUrl, appService, moduleService, backendService, dialog, snackBar, translateService);
    this.setUpdateUploadUrl();
  }

  loadModuleList(): Promise<void> {
    this.loadModuleListSpy();
    return Promise.resolve();
  }

  protected pageModules(): VeronaModuleClass[] {
    return this.listed;
  }

  protected pageListLoaded(): boolean {
    return this.listLoaded;
  }

  // eslint-disable-next-line class-methods-use-this
  changeSelectedModules(): void {
    // Selection behavior is tested in derived components.
  }
}

describe('ModulesDirective', () => {
  const createDirective = () => {
    const appService = {
      dataLoading: false,
      appConfig: {
        setPageTitle: jest.fn()
      }
    } as unknown as AppService;

    const moduleService = {} as ModuleService;

    const backendService = {
      deleteVeronaModules: jest.fn().mockReturnValue(of(true)),
      setModuleHelpUrls: jest.fn().mockReturnValue(of(true))
    } as unknown as jest.Mocked<BackendService>;

    const dialog = {
      open: jest.fn().mockReturnValue({
        afterClosed: jest.fn().mockReturnValue(of(true))
      })
    } as unknown as jest.Mocked<MatDialog>;

    const snackBar = {
      open: jest.fn()
    } as unknown as MatSnackBar;

    const translateService = {
      instant: jest.fn((key: string) => key)
    } as unknown as TranslateService;

    const directive = new TestModulesDirective(
      'https://server/',
      appService,
      moduleService,
      backendService,
      dialog,
      snackBar,
      translateService
    );

    return {
      directive,
      appService,
      backendService,
      dialog,
      snackBar,
      translateService
    };
  };

  it('computes upload url from server url and upload path', () => {
    const { directive } = createDirective();

    expect(directive.uploadUrl)
      .toBe('https://server/verona-modules?type=editor&type=player&type=schemer');
  });

  it('sets token and loads module list on init', () => {
    const { directive } = createDirective();
    jest.useFakeTimers();
    localStorage.setItem('t', 'token-123');

    directive.ngOnInit();
    jest.runAllTimers();

    expect(directive.loadModuleListSpy).toHaveBeenCalled();
    expect(directive.token).toBe('token-123');

    localStorage.removeItem('t');
    jest.useRealTimers();
  });

  it('deletes modules after confirmation', () => {
    const {
      directive, backendService, dialog, snackBar
    } = createDirective();
    directive.selectedModules = [{ key: 'm1' }] as VeronaModuleClass[];

    directive.deleteFiles();

    expect(dialog.open).toHaveBeenCalledWith(ConfirmDialogComponent, expect.anything());
    expect(backendService.deleteVeronaModules).toHaveBeenCalledWith(['m1']);
    expect(snackBar.open).toHaveBeenCalledWith(expect.stringMatching(/modules.deleted/), '', { duration: 1000 });
    expect(directive.loadModuleListSpy).toHaveBeenCalled();
  });

  it('shows error when delete fails', () => {
    const { directive, backendService, snackBar } = createDirective();
    directive.selectedModules = [{ key: 'm1' } as VeronaModuleClass];
    backendService.deleteVeronaModules.mockReturnValue(of(false));

    directive.deleteFiles();

    expect(snackBar.open).toHaveBeenCalledWith('modules.not-deleted', 'error', { duration: 3000 });
  });

  // Esc, a click beside the dialog and navigation close it with undefined (#1844)
  it.each([false, undefined])('aborts delete when the dialog closes with %s', result => {
    const { directive, backendService, dialog } = createDirective();
    directive.selectedModules = [{ key: 'm1' } as VeronaModuleClass];
    dialog.open.mockReturnValue({
      afterClosed: jest.fn().mockReturnValue(of(result))
    } as unknown as ReturnType<MatDialog['open']>);

    directive.deleteFiles();

    expect(backendService.deleteVeronaModules).not.toHaveBeenCalled();
  });

  it.each<[string, string[], string]>([
    ['one module', ['m1'], 'modules.delete-module'],
    ['several modules by their number', ['m1', 'm2'], 'modules.delete-modules']
  ])('asks before deleting %s', (_, keys, content) => {
    const { directive, dialog } = createDirective();
    directive.selectedModules = keys.map(key => ({ key }) as VeronaModuleClass);

    directive.deleteFiles();

    expect(dialog.open).toHaveBeenCalledWith(ConfirmDialogComponent, expect.objectContaining({
      data: expect.objectContaining({ content })
    }));
  });

  describe('question for the address of the help after an upload (#2526)', () => {
    const ASPECT_HELP = 'https://iqb-berlin.github.io/verona-modules-aspect/help/{version}/{lang}/';
    const module = (key: string, id: string, fileDateTime: number) => new VeronaModuleClass({
      key,
      sortKey: key,
      metadata: { id, name: id, version: '3.1.0' } as VeronaModuleMetadataDto,
      fileDateTime
    });

    // each to be called in fakeAsync
    // the page lists a schemer
    const listed = (setUp: ReturnType<typeof createDirective>) => {
      setUp.directive.listed = [module('schemer@2.9', 'iqb-schemer', 100)];
      setUp.directive.ngOnInit();
      tick();
      flushMicrotasks();
    };
    // an upload brings the modules given
    const uploaded = (setUp: ReturnType<typeof createDirective>, modules: VeronaModuleClass[]) => {
      setUp.directive.listed = [...setUp.directive.listed, ...modules];
      setUp.directive.uploadDone();
      flushMicrotasks();
    };
    const listedAndUploaded = (setUp: ReturnType<typeof createDirective>, modules: VeronaModuleClass[]) => {
      listed(setUp);
      uploaded(setUp, modules);
    };

    it('asks for the help of what the upload brought, with the address suggested, and stores it', fakeAsync(() => {
      const setUp = createDirective();
      const changes = [{ key: 'aspect-editor@3.1', helpUrl: ASPECT_HELP }];
      setUp.dialog.open.mockReturnValue({
        afterClosed: jest.fn().mockReturnValue(of(changes))
      } as unknown as ReturnType<MatDialog['open']>);

      listedAndUploaded(setUp, [module('aspect-editor@3.1', 'iqb-editor-aspect', 200)]);

      expect(setUp.dialog.open).toHaveBeenCalledWith(ModuleHelpDialogComponent, {
        data: {
          afterUpload: true,
          modules: [{
            key: 'aspect-editor@3.1', name: 'iqb-editor-aspect', version: '3.1.0', helpUrl: null, suggested: ASPECT_HELP
          }]
        }
      });
      expect(setUp.backendService.setModuleHelpUrls).toHaveBeenCalledWith(changes);
      expect(setUp.directive.loadModuleListSpy).toHaveBeenCalledTimes(3);
    }));

    it('asks nothing after an upload that brought no module', fakeAsync(() => {
      const setUp = createDirective();

      listedAndUploaded(setUp, []);

      expect(setUp.dialog.open).not.toHaveBeenCalled();
    }));

    // Compared with no list, every module of the page would pass for one the upload brought.
    it('asks nothing while the page has no list from before the upload, and then only for what the next brings',
      fakeAsync(() => {
        const setUp = createDirective();
        // the first load failed, in a fresh session: the page lists nothing
        setUp.directive.listLoaded = false;
        setUp.directive.ngOnInit();
        tick();
        flushMicrotasks();
        setUp.directive.listLoaded = true;

        uploaded(setUp, [
          module('schemer@2.9', 'iqb-schemer', 100),
          module('aspect-editor@3.1', 'iqb-editor-aspect', 200)
        ]);
        expect(setUp.dialog.open).not.toHaveBeenCalled();

        uploaded(setUp, [module('aspect-player@2.4', 'iqb-player-aspect', 300)]);
        expect(setUp.dialog.open).toHaveBeenCalledTimes(1);
        expect(setUp.dialog.open).toHaveBeenCalledWith(ModuleHelpDialogComponent, {
          data: expect.objectContaining({ modules: [expect.objectContaining({ key: 'aspect-player@2.4' })] })
        });
      }));

    it('asks nothing on a page left before the list was loaded again', fakeAsync(() => {
      const setUp = createDirective();
      // the first load lists the page, the second follows the upload
      jest.spyOn(setUp.directive, 'loadModuleList')
        .mockImplementationOnce(() => Promise.resolve())
        .mockImplementationOnce(() => {
          setUp.directive.ngOnDestroy();
          return Promise.resolve();
        });

      listedAndUploaded(setUp, [module('aspect-editor@3.1', 'iqb-editor-aspect', 200)]);

      expect(setUp.dialog.open).not.toHaveBeenCalled();
    }));

    // Esc, a click beside the dialog and navigation close it with undefined (#1844)
    it.each([false, undefined])('stores nothing when the dialog closes with %s', fakeAsync((result?: false) => {
      const setUp = createDirective();
      setUp.dialog.open.mockReturnValue({
        afterClosed: jest.fn().mockReturnValue(of(result))
      } as unknown as ReturnType<MatDialog['open']>);

      listedAndUploaded(setUp, [module('aspect-editor@3.1', 'iqb-editor-aspect', 200)]);

      expect(setUp.dialog.open).toHaveBeenCalled();
      expect(setUp.backendService.setModuleHelpUrls).not.toHaveBeenCalled();
    }));
  });

  // A file older than the installed version is noted in its row, not in the error box (#2268)
  describe('upload of a file the API holds back', () => {
    it('names the installed version in the row of the file', () => {
      const { directive, translateService } = createDirective();
      const refusal = new HttpErrorResponse({
        status: 409,
        error: { statusCode: 409, custom: { installedVersion: '3.1.9' } }
      });

      expect(directive.describeUploadError(refusal)).toBe('modules.newer-installed');
      expect(translateService.instant).toHaveBeenCalledWith('modules.newer-installed', { version: '3.1.9' });
    });

    // The reason the API gives is named in the language of the interface (#2318)
    it.each([
      ['module-type-not-accepted', 'modules.type-not-accepted'],
      ['module-metadata-invalid', 'modules.metadata-invalid']
    ])('names the reason %s in the row of the file', (reason, key) => {
      const { directive } = createDirective();
      const refusal = new HttpErrorResponse({
        status: 406,
        error: { statusCode: 406, message: 'English message', custom: { reason } }
      });

      expect(directive.describeUploadError(refusal)).toBe(key);
    });

    it.each([
      ['an error without a reason', 406, { statusCode: 406, message: 'verona module type not accepted' }],
      ['a reason of the package page', 400, { statusCode: 400, custom: { reason: 'package-not-zip' } }],
      ['a conflict without a version', 409, { statusCode: 409 }]
    ])('leaves %s to the generic text', (_, status, error) => {
      const { directive } = createDirective();

      expect(directive.describeUploadError(new HttpErrorResponse({ status, error }))).toBeUndefined();
    });
  });
});

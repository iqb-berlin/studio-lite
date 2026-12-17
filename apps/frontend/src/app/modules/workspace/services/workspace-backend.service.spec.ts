import { readFileSync } from 'fs';
import { join } from 'path';
import { TestBed } from '@angular/core/testing';
import { HttpResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import {
  CodeBookContentSetting,
  RequestReportDto,
  UnitDefinitionDto,
  UnitPropertiesDto,
  UnitSchemeDto,
  WorkspaceGroupFullDto,
  UnitItemDto,
  UnitRichNotesDto,
  UnitLockDto
} from '@studio-lite-lib/api-dto';
import { createMock } from '@golevelup/ts-jest';
import { filter, firstValueFrom, Observable } from 'rxjs';
import { FAILED_UNIT_LIST, WorkspaceBackendService } from './workspace-backend.service';
import { ERRORS_SHOWN_BY_CALLER, IS_BACKGROUND_REQUEST } from '../../../interceptors/request-classification';

describe('WorkspaceBackendService', () => {
  let service: WorkspaceBackendService;
  let httpMock: HttpTestingController;
  const serverUrl = 'http://localhost:3000/api/';
  const emptyWorkspaceGroup: WorkspaceGroupFullDto = {
    id: 0,
    name: '',
    settings: {
      states: [],
      defaultEditor: '',
      defaultPlayer: '',
      defaultSchemer: ''
    }
  };

  const expectObservableValue = async <T>(observable: Observable<T>, expected: T): Promise<void> => {
    const result = await firstValueFrom(observable);
    expect(result).toEqual(expected);
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        WorkspaceBackendService,
        { provide: 'SERVER_URL', useValue: serverUrl }
      ]
    });
    service = TestBed.inject(WorkspaceBackendService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('getWorkspaceGroupStates', () => {
    it('should return empty state on error', async () => {
      const resultPromise = expectObservableValue(service.getWorkspaceGroupStates(1), emptyWorkspaceGroup);

      const req = httpMock.expectOne(`${serverUrl}workspace-groups/1`);
      req.error(new ProgressEvent('error'));

      await resultPromise;
    });
  });

  describe('getUnitList', () => {
    it('should tell a list that could not be loaded from that of a workspace without units', async () => {
      const failed = firstValueFrom(service.getUnitList(1));
      httpMock.expectOne(`${serverUrl}workspaces/1/units`).error(new ProgressEvent('error'));
      const empty = firstValueFrom(service.getUnitList(1));
      httpMock.expectOne(`${serverUrl}workspaces/1/units`).flush([]);

      await expect(failed).resolves.toBe(FAILED_UNIT_LIST);
      await expect(empty).resolves.not.toBe(FAILED_UNIT_LIST);
    });
  });

  describe('getUnitExportContents', () => {
    it('should return null on error, so that no file is left out for it', async () => {
      const resultPromise = expectObservableValue(service.getUnitExportContents(1), null);

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/units/export-contents`);
      req.error(new ProgressEvent('error'));

      await resultPromise;
    });
  });

  describe('deleteUnits', () => {
    // the ids in the body: those of a large selection did not fit into the request line (#2333)
    it('should delete the units of the body and return the report', async () => {
      const report: RequestReportDto = {
        source: 'unit-delete', messages: [{ objectKey: 'K2', messageKey: 'unit-patch.locked' }]
      };
      const resultPromise = expectObservableValue(service.deleteUnits(1, [1, 2, 3]), report);

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/units`);
      expect(req.request.method).toBe('DELETE');
      expect(req.request.body).toEqual({ ids: [1, 2, 3] });
      req.flush(report);

      await resultPromise;
    });
  });

  describe('submitUnits', () => {
    it('should submit units to dropbox', async () => {
      const mockReport: RequestReportDto = {
        source: 'submit',
        messages: []
      };

      const resultPromise = expectObservableValue(service.submitUnits(1, 10, [1, 2]), mockReport);

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/units/drop-box-history`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ targetId: 10, ids: [1, 2] });
      req.flush(mockReport);

      await resultPromise;
    });
  });

  describe('moveUnits', () => {
    it('should move units to target workspace', async () => {
      const mockReport: RequestReportDto = {
        source: 'move',
        messages: []
      };

      const resultPromise = expectObservableValue(service.moveUnits(1, [1, 2], 2), mockReport);

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/units/workspace-id`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ targetId: 2, ids: [1, 2] });
      req.flush(mockReport);

      await resultPromise;
    });
  });

  describe('copyUnits', () => {
    it('should copy units without comments', async () => {
      const mockReport: RequestReportDto = {
        source: 'copy',
        messages: []
      };

      const resultPromise = expectObservableValue(service.copyUnits(1, [1, 2]), mockReport);

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/units`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ ids: [1, 2], addComments: undefined });
      req.flush(mockReport);

      await resultPromise;
    });

    it('should copy units with comments', async () => {
      const mockReport: RequestReportDto = {
        source: 'copy',
        messages: []
      };

      const resultPromise = expectObservableValue(service.copyUnits(1, [1, 2], true), mockReport);

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/units`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ ids: [1, 2], addComments: true });
      req.flush(mockReport);

      await resultPromise;
    });
  });

  describe('getUnitProperties', () => {
    it('should fetch unit properties', async () => {
      const mockData: UnitPropertiesDto = {
        id: 1,
        key: 'unit1',
        name: 'Unit 1'
      };

      const resultPromise = expectObservableValue(service.getUnitProperties(1, 1), mockData);

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/units/1/properties`);
      expect(req.request.method).toBe('GET');
      req.flush(mockData);

      await resultPromise;
    });

    it('should return null if workspaceId is 0', async () => {
      await expectObservableValue(service.getUnitProperties(0, 1), null);
    });

    it('should return null if unitId is 0', async () => {
      await expectObservableValue(service.getUnitProperties(1, 0), null);
    });
  });

  describe('getUnitDefinition', () => {
    it('should fetch unit definition', async () => {
      const mockData: UnitDefinitionDto = {
        definition: 'def',
        variables: []
      };

      const resultPromise = expectObservableValue(service.getUnitDefinition(1, 1), mockData);

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/units/1/definition`);
      expect(req.request.method).toBe('GET');
      req.flush(mockData);

      await resultPromise;
    });

    it('should return null if workspaceId is 0', async () => {
      await expectObservableValue(service.getUnitDefinition(0, 1), null);
    });

    it('should return null if unitId is 0', async () => {
      await expectObservableValue(service.getUnitDefinition(1, 0), null);
    });
  });

  describe('getUnitScheme', () => {
    it('should fetch unit scheme', async () => {
      const mockData: UnitSchemeDto = {
        scheme: 'scheme',
        schemeType: 'type'
      };

      const resultPromise = expectObservableValue(service.getUnitScheme(1, 1), mockData);

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/units/1/scheme`);
      expect(req.request.method).toBe('GET');
      req.flush(mockData);

      await resultPromise;
    });

    it('should return null if workspaceId is 0', async () => {
      await expectObservableValue(service.getUnitScheme(0, 1), null);
    });

    it('should return null if unitId is 0', async () => {
      await expectObservableValue(service.getUnitScheme(1, 0), null);
    });
  });

  describe('renameUnitGroup', () => {
    it('should rename unit group and return true', async () => {
      const resultPromise = expectObservableValue(service.renameUnitGroup(1, 'Old Name', 'New Name'), true);

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/group-name`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({
        groupName: 'Old Name',
        newGroupName: 'New Name',
        operation: 'rename'
      });
      req.flush(null);

      await resultPromise;
    });
  });

  describe('setGroupUnits', () => {
    it('should set units for a group and return the report', async () => {
      const report = { source: 'unit-group', messages: [{ objectKey: 'U2', messageKey: 'unit-patch.locked' }] };
      const resultPromise = expectObservableValue(service.setGroupUnits(1, 'Group 1', [1, 2, 3]), report);

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/units/group-name`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ name: 'Group 1', ids: [1, 2, 3] });
      req.flush(report);

      await resultPromise;
    });
  });

  describe('getCodingReport', () => {
    it('should propagate errors', async () => {
      const resultPromise = firstValueFrom(service.getCodingReport(1));

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/units/scheme`);
      req.error(new ProgressEvent('error'));

      await expect(resultPromise).rejects.toBeTruthy();
    });
  });

  describe('getUnitItems', () => {
    it('should fetch unit items without metadata', async () => {
      const mockData: UnitItemDto[] = [
        { id: 'item1' }
      ];

      const resultPromise = expectObservableValue(service.getUnitItems(1, 1), mockData);

      const req = httpMock.expectOne(
        request => request.url === `${serverUrl}workspaces/1/units/1/items` &&
          request.params.get('withoutMetadata') === 'true'
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockData);

      await resultPromise;
    });

    it('should return an empty array without asking for unit 0', async () => {
      await expectObservableValue(service.getUnitItems(1, 0), []);
      httpMock.expectNone(() => true);
    });

    it('should return an empty array without asking for a unit that is no number', async () => {
      await expectObservableValue(service.getUnitItems(1, Number('abc')), []);
      httpMock.expectNone(() => true);
    });

    it('should return an empty array without asking for workspace 0', async () => {
      await expectObservableValue(service.getUnitItems(0, 1), []);
      httpMock.expectNone(() => true);
    });
  });

  describe('getUnitRichNotes', () => {
    it('should fetch the rich notes of the unit', async () => {
      const mockData: UnitRichNotesDto = { tags: [], notes: [] };
      const resultPromise = expectObservableValue(service.getUnitRichNotes(1, 1), mockData);

      const req = httpMock.expectOne(`${serverUrl}workspaces/1/units/1/rich-notes`);
      expect(req.request.method).toBe('GET');
      req.flush(mockData);

      await resultPromise;
    });

    it('should return no notes without asking for unit 0', async () => {
      await expectObservableValue(service.getUnitRichNotes(1, 0), { tags: [], notes: [] });
      httpMock.expectNone(() => true);
    });
  });

  // a failed count is not taken for no notes (#2135)
  it('tells from the count whether the unit has rich notes, or that it is not known', () => {
    const answers: (boolean | undefined)[] = [];
    service.hasUnitRichNotes(1, 2).subscribe(answer => answers.push(answer));
    httpMock.expectOne(`${serverUrl}workspaces/1/units/2/rich-notes/count`).flush(3);
    service.hasUnitRichNotes(1, 2).subscribe(answer => answers.push(answer));
    httpMock.expectOne(`${serverUrl}workspaces/1/units/2/rich-notes/count`).flush(0);
    service.hasUnitRichNotes(1, 2).subscribe(answer => answers.push(answer));
    httpMock.expectOne(`${serverUrl}workspaces/1/units/2/rich-notes/count`)
      .flush(null, { status: 500, statusText: 'Server Error' });

    expect(answers).toEqual([true, false, undefined]);
  });
  // the ids of a large selection did not fit into the request line, and the book did not come (#2300)
  it('should send the chosen units and the content settings in the body', () => {
    const contentSetting: CodeBookContentSetting = {
      exportFormat: 'json',
      missingsProfile: '',
      hasOnlyManualCoding: true,
      hasGeneralInstructions: true,
      hasDerivedVars: true,
      hasClosedVars: false,
      hasOnlyVarsWithCodes: true,
      codeLabelToUpper: true,
      showScore: true,
      hideItemVarRelation: true,
      trainingRequirement: 'not-required'
    };
    const chosen = Array.from({ length: 2000 }, (_, index) => 100000 + index);
    service.getCodingBook(1, '', contentSetting, chosen).subscribe();
    const request = httpMock.expectOne(`${serverUrl}workspaces/1/units/coding-book`);
    expect(request.request.method).toBe('POST');
    expect(request.request.urlWithParams).toBe(`${serverUrl}workspaces/1/units/coding-book`);
    expect(request.request.body).toEqual({ ids: chosen, contentSetting });
    request.flush(new Blob(['[]']));
  });

  it.each([[5, '5'], [undefined, null]])(
    'should ask for the rich note tags of workspace group %p with the parameter %p',
    (workspaceGroupId, param) => {
      service.getUnitRichNoteTags(workspaceGroupId).subscribe();
      const request = httpMock.expectOne(req => req.url === `${serverUrl}settings/unit-rich-note-tags`);
      expect(request.request.params.get('workspaceGroupId')).toBe(param);
      request.flush([]);
    });

  // An empty answer to the upload named a key that no translation file holds (#2237).
  describe('uploadUnits', () => {
    it('should report an empty answer with a German text', async () => {
      const german = JSON.parse(readFileSync(join(__dirname, '../../../../assets/i18n/de.json'), 'utf8'));
      const files = createMock<FileList>({ 0: new File(['unit'], 'unit.xml'), length: 1 });
      const report = firstValueFrom(service.uploadUnits(1, files)
        .pipe(filter((event): event is RequestReportDto => typeof event !== 'number')));

      httpMock.expectOne(`${serverUrl}workspaces/1`).event(new HttpResponse<RequestReportDto>({ body: null }));

      const key = (await report).messages[0].messageKey;
      expect(key.split('.').reduce<unknown>((texts, part) => (texts as Record<string, unknown>)?.[part], german))
        .toEqual(expect.any(String));
    });
  });
  // The edit lock of a unit (#87)
  describe('unit locks', () => {
    const holder: UnitLockDto = {
      unitId: 7, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession: false
    };

    it('should ask for the locks in the background, so that asking keeps no session active', () => {
      service.getUnitLocks(4).subscribe();

      const req = httpMock.expectOne(`${serverUrl}workspaces/4/units/locks`);
      expect(req.request.context.get(IS_BACKGROUND_REQUEST)).toBe(true);
      req.flush([]);
    });

    it('should grant the lock the server answers with', async () => {
      const answer = firstValueFrom(service.lockUnit(4, 7));

      const req = httpMock.expectOne(`${serverUrl}workspaces/4/units/7/lock`);
      req.flush({ ...holder, ownSession: true });

      await expect(answer).resolves.toEqual({ granted: true, lock: { ...holder, ownSession: true } });
    });

    it('should name the holder of a lock refused, and show the refusal itself', async () => {
      const answer = firstValueFrom(service.lockUnit(4, 7));

      const req = httpMock.expectOne(`${serverUrl}workspaces/4/units/7/lock`);
      expect(req.request.context.get(ERRORS_SHOWN_BY_CALLER)).toEqual([423]);
      req.flush({ custom: holder }, { status: 423, statusText: 'Locked' });

      await expect(answer).resolves.toEqual({ granted: false, lock: holder });
    });

    it('should answer null for any other failure, which the error box reports', async () => {
      const answer = firstValueFrom(service.lockUnit(4, 7));

      httpMock.expectOne(`${serverUrl}workspaces/4/units/7/lock`)
        .flush(null, { status: 403, statusText: 'Forbidden' });

      await expect(answer).resolves.toBeNull();
    });

    it('should count the lock of a unit deleted meanwhile as given back, without an error box', async () => {
      const released = firstValueFrom(service.unlockUnit(4, 7));

      const req = httpMock.expectOne(`${serverUrl}workspaces/4/units/7/lock`);
      expect(req.request.context.get(ERRORS_SHOWN_BY_CALLER)).toEqual([404]);
      req.flush(null, { status: 404, statusText: 'Not Found' });

      await expect(released).resolves.toBe(true);
    });
  });

  // A change the server refuses for the edit lock is shown by the workspace, not by the error box (#2386)
  describe('changes refused for the edit lock', () => {
    const holder: UnitLockDto = {
      unitId: 7, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession: false
    };
    const unitUrl = `${serverUrl}workspaces/4/units/7`;
    const changes: [string, () => Observable<unknown>, string, unknown][] = [
      ['properties', () => service.setUnitProperties(4, { id: 7 }), `${unitUrl}/properties`, false],
      ['metadata', () => service.setUnitMetadata(4, 7, {}), `${unitUrl}/metadata`, null],
      ['definition', () => service.setUnitDefinition(4, 7, {}), `${unitUrl}/definition`, false],
      ['scheme', () => service.setUnitScheme(4, 7, { scheme: '', schemeType: '' }), `${unitUrl}/scheme`, false],
      ['a new note', () => service.addUnitRichNote(4, 7, { unitId: 7, tagId: 't', content: '' }),
        `${unitUrl}/rich-notes`, null],
      ['a note', () => service.patchUnitRichNote(4, 7, 3, {}), `${unitUrl}/rich-notes/3`, false],
      ['the items of a note', () => service.patchUnitRichNoteItems(4, 7, 3, { itemReferences: [] }),
        `${unitUrl}/rich-notes/3/items`, false],
      ['a note deleted', () => service.deleteUnitRichNote(4, 7, 3), `${unitUrl}/rich-notes/3`, false]
    ];
    let refusals: unknown[];

    beforeEach(() => {
      refusals = [];
      service.lockRefusals$.subscribe(refusal => refusals.push(refusal));
    });

    it.each(changes)('should report a refusal of %s with its holder, and fail as usual', async (
      _,
      change,
      url,
      failed
    ) => {
      const answer = firstValueFrom(change());

      const req = httpMock.expectOne(url);
      expect(req.request.context.get(ERRORS_SHOWN_BY_CALLER)).toEqual([423]);
      req.flush({ custom: holder }, { status: 423, statusText: 'Locked' });

      await expect(answer).resolves.toBe(failed);
      expect(refusals).toEqual([{ unitId: 7, lock: holder }]);
    });

    it('should report a refusal without a holder when no session holds the unit', async () => {
      const answer = firstValueFrom(service.setUnitDefinition(4, 7, {}));

      httpMock.expectOne(`${unitUrl}/definition`)
        .flush({ custom: { unitId: 7 } }, { status: 423, statusText: 'Locked' });

      await expect(answer).resolves.toBe(false);
      expect(refusals).toEqual([{ unitId: 7, lock: undefined }]);
    });

    it('should report no other failure, which the error box shows', async () => {
      const answer = firstValueFrom(service.setUnitDefinition(4, 7, {}));

      httpMock.expectOne(`${unitUrl}/definition`)
        .flush(null, { status: 500, statusText: 'Server Error' });

      await expect(answer).resolves.toBe(false);
      expect(refusals).toEqual([]);
    });
  });
});

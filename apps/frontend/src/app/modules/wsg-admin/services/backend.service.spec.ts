import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { BackendService } from './backend.service';
import { ERRORS_SHOWN_BY_CALLER } from '../../../interceptors/request-classification';

describe('WsgAdmin BackendService', () => {
  let service: BackendService;
  let httpMock: HttpTestingController;
  const serverUrl = 'http://test-server/api/';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        BackendService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: 'SERVER_URL', useValue: serverUrl }
      ]
    });

    service = TestBed.inject(BackendService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('revokeUnitLock', () => {
    const acquiredAt = new Date('2026-12-08T08:00:00.123Z');
    const revoke = () => httpMock.expectOne(request => request.method === 'DELETE' &&
      request.url === `${serverUrl}workspace-groups/2/unit-locks/7`);

    // Only the lock the table shows is taken; gone since, its 409 is no error for the box (#2416)
    it('should name the lock by when it was taken, and answer its 409 as changed', done => {
      service.revokeUnitLock(2, 7, acquiredAt).subscribe(result => {
        expect(result).toBe('changed');
        done();
      });

      const request = revoke();
      expect(request.request.params.get('acquiredAt')).toBe('2026-12-08T08:00:00.123Z');
      expect(request.request.context.get(ERRORS_SHOWN_BY_CALLER)).toEqual([409]);
      request.flush('conflict', { status: 409, statusText: 'Conflict' });
    });

    it('should answer any other failure as failed', done => {
      service.revokeUnitLock(2, 7, acquiredAt).subscribe(result => {
        expect(result).toBe('failed');
        done();
      });

      revoke().flush('error', { status: 500, statusText: 'Server Error' });
    });
  });

  describe('getWorkspacesByUser', () => {
    // An empty list instead would show the user without rights in the group, and saving one role
    // would remove the user from every other workspace of the group (#2074).
    it('should answer a failed request with null', done => {
      service.getWorkspacesByUser(2, 7).subscribe(result => {
        expect(result).toBeNull();
        done();
      });

      httpMock.expectOne(`${serverUrl}workspace-groups/2/users/7/workspaces`)
        .flush('error', { status: 500, statusText: 'Server Error' });
    });
  });

  describe('getUsersByWorkspace', () => {
    // An empty list instead would show the workspace without users, and saving one role would
    // remove everyone else from it (#2074).
    it('should answer a failed request with null', done => {
      service.getUsersByWorkspace(3).subscribe(result => {
        expect(result).toBeNull();
        done();
      });

      httpMock.expectOne(`${serverUrl}workspaces/3/access`)
        .flush('error', { status: 500, statusText: 'Server Error' });
    });
  });

  describe('deleteWorkspaces', () => {
    it('returns true on success', done => {
      service.deleteWorkspaces([1, 2]).subscribe(result => {
        expect(result).toBe(true);
        done();
      });

      const req = httpMock.expectOne(r => r.url === `${serverUrl}workspaces`);
      expect(req.request.method).toBe('DELETE');
      expect(req.request.params.getAll('id')).toEqual(['1', '2']);
      req.flush(false);
    });
  });

  describe('moveWorkspaces', () => {
    it('returns true on success', done => {
      service.moveWorkspaces(9, [3, 4]).subscribe(result => {
        expect(result).toBe(true);
        done();
      });

      const req = httpMock.expectOne(`${serverUrl}workspaces/group-id`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ targetId: 9, ids: [3, 4] });
      req.flush({ ok: true });
    });
  });
});

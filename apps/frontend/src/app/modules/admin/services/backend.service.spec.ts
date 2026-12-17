import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { UserFullDto } from '@studio-lite-lib/api-dto';
import { BackendService } from './backend.service';

describe('Admin BackendService', () => {
  let service: BackendService;
  let httpMock: HttpTestingController;
  const baseUrl = 'http://test-url.com/';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        BackendService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: 'SERVER_URL', useValue: baseUrl }
      ]
    });

    service = TestBed.inject(BackendService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('setWorkspaceGroupProfiles', () => {
    // The API lays the settings sent over the stored ones: anything but the profiles would
    // overwrite the group's states or default modules (#1960).
    it('should send the profiles and no other setting of the group', done => {
      const profiles = [{ id: 'profile1', label: 'Profile 1' }];

      service.setWorkspaceGroupProfiles(profiles, 3).subscribe(result => {
        expect(result).toBe(true);
        done();
      });

      const req = httpMock.expectOne(`${baseUrl}workspace-groups/3`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ id: 3, settings: { profiles } });
      req.flush(false);
    });
  });

  describe('setModuleHelpUrls (#2526)', () => {
    it('should send the addresses one after the other and answer true when one was stored', done => {
      service.setModuleHelpUrls([
        { key: 'editor@1.0', helpUrl: 'https://example.org/{lang}/' },
        { key: 'player@2.0', helpUrl: null }
      ]).subscribe(result => {
        expect(result).toBe(true);
        done();
      });

      const first = httpMock.expectOne(`${baseUrl}verona-modules/editor@1.0`);
      expect(first.request.body).toEqual({ helpUrl: 'https://example.org/{lang}/' });
      httpMock.expectNone(`${baseUrl}verona-modules/player@2.0`);
      first.flush(null, { status: 500, statusText: 'Server Error' });
      const second = httpMock.expectOne(`${baseUrl}verona-modules/player@2.0`);
      expect(second.request.body).toEqual({ helpUrl: null });
      second.flush(null);
    });
  });

  describe('getMissingsProfiles', () => {
    // Without a value the missings form never watches for changes and cannot be saved (#1943).
    it('should answer a failed request with an empty list', done => {
      service.getMissingsProfiles().subscribe(result => {
        expect(result).toEqual([]);
        done();
      });

      httpMock.expectOne(`${baseUrl}settings/missings-profiles`)
        .flush('error', { status: 500, statusText: 'Server Error' });
    });
  });

  describe('getAppConfig', () => {
    // The app's getConfig answers with the defaults instead, and the form would offer them for
    // saving over the stored config (#1968).
    it('should answer a failed request with null', done => {
      service.getAppConfig().subscribe(result => {
        expect(result).toBeNull();
        done();
      });

      httpMock.expectOne(`${baseUrl}settings/config`)
        .flush('error', { status: 500, statusText: 'Server Error' });
    });
  });

  // Without stored settings the API answers its defaults, so null can only mean the load failed: the admin
  // card then says so instead of showing empty fields (#2191).
  describe('getProfilesRegistry', () => {
    it('should answer a failed request with null', done => {
      service.getProfilesRegistry().subscribe(result => {
        expect(result).toBeNull();
        done();
      });

      httpMock.expectOne(`${baseUrl}settings/profiles-registry`)
        .flush('error', { status: 500, statusText: 'Server Error' });
    });
  });

  describe('getUnitExportConfig', () => {
    it('should answer a failed request with null', done => {
      service.getUnitExportConfig().subscribe(result => {
        expect(result).toBeNull();
        done();
      });

      httpMock.expectOne(`${baseUrl}settings/unit-export-config`)
        .flush('error', { status: 500, statusText: 'Server Error' });
    });
  });

  describe('getWorkspaceGroupAdmins', () => {
    // An empty list instead would show the group without admins, and saving one check would
    // replace the stored ones (#2070).
    it('should answer a failed request with null', done => {
      service.getWorkspaceGroupAdmins(5).subscribe(result => {
        expect(result).toBeNull();
        done();
      });

      httpMock.expectOne(`${baseUrl}workspace-groups/5/admins`)
        .flush('error', { status: 500, statusText: 'Server Error' });
    });
  });

  describe('getWorkspaceGroupsByAdmin', () => {
    // An empty list instead would show the user administering no group, and saving one check
    // would replace the stored ones (#2070).
    it('should answer a failed request with null', done => {
      service.getWorkspaceGroupsByAdmin(7).subscribe(result => {
        expect(result).toBeNull();
        done();
      });

      httpMock.expectOne(`${baseUrl}users/7/administered-groups`)
        .flush('error', { status: 500, statusText: 'Server Error' });
    });
  });

  describe('getUnitRichNoteTagsConfig', () => {
    // An empty config instead would show the form an empty field to save over the stored URLs
    // (#1993).
    it('should answer a failed request with null', done => {
      service.getUnitRichNoteTagsConfig().subscribe(result => {
        expect(result).toBeNull();
        done();
      });

      httpMock.expectOne(`${baseUrl}settings/unit-rich-note-tags-config`)
        .flush('error', { status: 500, statusText: 'Server Error' });
    });
  });

  describe('getUsersFull', () => {
    it('requests users with full param without activity header', done => {
      const users: UserFullDto[] = [{ id: 2 } as UserFullDto];

      service.getUsersFull().subscribe(result => {
        expect(result).toEqual(users);
        done();
      });

      const req = httpMock.expectOne(r => r.url === `${baseUrl}users`);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('full')).toBe('true');
      expect(req.request.headers.has('x-activity-intent')).toBe(false);
      req.flush(users);
    });

    it('sets activity intent header when explicitly requested', done => {
      const users: UserFullDto[] = [{ id: 2 } as UserFullDto];

      service.getUsersFullWithActivity().subscribe(result => {
        expect(result).toEqual(users);
        done();
      });

      const req = httpMock.expectOne(r => r.url === `${baseUrl}users`);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('full')).toBe('true');
      expect(req.request.headers.get('x-activity-intent')).toBe('user');
      req.flush(users);
    });
  });

  describe('getUserWorkspaces', () => {
    it('answers null, not an empty list, when the workspaces cannot be loaded (#942)', done => {
      service.getUserWorkspaces(3).subscribe(result => {
        expect(result).toBeNull();
        done();
      });

      httpMock.expectOne(`${baseUrl}users/3/workspaces`)
        .flush('', { status: 500, statusText: 'Server Error' });
    });
  });

  // Blanks copied along with an address made the account unsaveable in the dialog (#2147).
  describe('user data', () => {
    it('should send a new user with the e-mail address trimmed (#2147)', () => {
      service.addUser({
        name: 'hugo', password: 'secret', isAdmin: false, description: '', email: ' hugo@example.org '
      }).subscribe();

      const req = httpMock.expectOne(`${baseUrl}users`);
      expect(req.request.body.email).toBe('hugo@example.org');
      req.flush(5);
    });

    it('should send changed user data with the e-mail address trimmed (#2147)', () => {
      service.changeUserData(4, { id: 4, email: ' hugo@example.org ' }).subscribe();

      const req = httpMock.expectOne(`${baseUrl}users/4`);
      expect(req.request.body).toEqual({ id: 4, email: 'hugo@example.org' });
      req.flush(null);
    });
  });

  describe('deleteUsers', () => {
    it('returns true on success', done => {
      service.deleteUsers([1, 2]).subscribe(result => {
        expect(result).toBe(true);
        done();
      });

      const req = httpMock.expectOne(r => r.url === `${baseUrl}users`);
      expect(req.request.method).toBe('DELETE');
      expect(req.request.params.getAll('id')).toEqual(['1', '2']);
      req.flush(false);
    });
  });

  describe('deleteVeronaModules', () => {
    it('returns true on success', done => {
      service.deleteVeronaModules(['m1', 'm2']).subscribe(result => {
        expect(result).toBe(true);
        done();
      });

      const req = httpMock.expectOne(r => r.url === `${baseUrl}verona-modules`);
      expect(req.request.method).toBe('DELETE');
      expect(req.request.params.getAll('key')).toEqual(['m1', 'm2']);
      req.flush(false);
    });
  });

  describe('deleteWorkspaceGroups', () => {
    it('returns true on success', done => {
      service.deleteWorkspaceGroups([5, 6]).subscribe(result => {
        expect(result).toBe(true);
        done();
      });

      const req = httpMock.expectOne(r => r.url === `${baseUrl}workspace-groups`);
      expect(req.request.method).toBe('DELETE');
      expect(req.request.params.getAll('id')).toEqual(['5', '6']);
      req.flush(false);
    });
  });

  describe('deleteResourcePackages', () => {
    it('returns true on success', done => {
      service.deleteResourcePackages([10, 11]).subscribe(result => {
        expect(result).toBe(true);
        done();
      });

      const req = httpMock.expectOne(r => r.url === `${baseUrl}resource-packages`);
      expect(req.request.method).toBe('DELETE');
      expect(req.request.params.getAll('id')).toEqual(['10', '11']);
      req.flush(false);
    });
  });
});

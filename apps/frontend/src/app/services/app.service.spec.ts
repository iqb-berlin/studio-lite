import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { AuthDataDto } from '@studio-lite-lib/api-dto';
import { AppService } from './app.service';
import { AppHttpError } from '../classes/app-http-error.class';

describe('AppService', () => {
  let service: AppService;

  beforeEach(() => {
    const titleServiceMock = {
      setTitle: jest.fn(),
      getTitle: jest.fn()
    };

    TestBed.configureTestingModule({
      providers: [
        AppService,
        { provide: Title, useValue: titleServiceMock }
      ]
    });

    service = TestBed.inject(AppService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('defaultAuthData', () => {
    it('should have correct default values', () => {
      expect(AppService.defaultAuthData).toEqual({
        userId: 0,
        userName: '',
        userLongName: '',
        isAdmin: false,
        workspaces: [],
        reviews: []
      });
    });
  });

  describe('authData getter and setter', () => {
    it('should return default authData initially', () => {
      expect(service.authData).toEqual(AppService.defaultAuthData);
    });

    it('should emit authDataChanged event when authData is set', done => {
      const testAuthData: AuthDataDto = {
        userId: 456,
        userName: 'anotherUser',
        userLongName: 'Another User',
        isAdmin: false,
        workspaces: [],
        reviews: []
      };

      service.authDataChanged.subscribe((data: AuthDataDto) => {
        expect(data).toEqual(testAuthData);
        done();
      });

      service.authData = testAuthData;
    });

    // A login, a successful check or a logout settles the question the failed check left open (#2112).
    it('should end a failed check of the stored login when auth data is set', () => {
      service.setAuthCheckFailed(true);

      service.authData = AppService.defaultAuthData;

      expect(service.authCheckFailed()).toBe(false);
    });

    // Once a login is known, a failing second request for it must not hide it behind the hint.
    it.each<[string, Partial<AuthDataDto>]>([
      ['an account', { userId: 3 }],
      ['a review', { reviews: [{ id: 7, name: 'R', workspaceId: 1 } as AuthDataDto['reviews'][number]] }]
    ])('should not mark the check as failed once the login of %s is known', (_: string, login) => {
      service.authData = { ...AppService.defaultAuthData, ...login };

      service.setAuthCheckFailed(true);

      expect(service.authCheckFailed()).toBe(false);
    });
  });

  describe('processMessagePost', () => {
    it('should emit postMessage$ when message has type', done => {
      const testMessage = {
        data: { type: 'test-type', payload: 'test-payload' }
      } as MessageEvent;

      service.postMessage$.subscribe((msg: MessageEvent) => {
        expect(msg).toEqual(testMessage);
        done();
      });

      service.processMessagePost(testMessage);
    });

    it('should not emit postMessage$ when message type is undefined', done => {
      const testMessage = {
        data: { payload: 'test-payload' }
      } as MessageEvent;

      let emitted = false;
      service.postMessage$.subscribe(() => {
        emitted = true;
      });

      service.processMessagePost(testMessage);

      setTimeout(() => {
        expect(emitted).toBe(false);
        done();
      }, 50);
    });

    it('should not emit postMessage$ when message type is null', done => {
      const testMessage = {
        data: { type: null, payload: 'test-payload' }
      } as MessageEvent;

      let emitted = false;
      service.postMessage$.subscribe(() => {
        emitted = true;
      });

      service.processMessagePost(testMessage);

      setTimeout(() => {
        expect(emitted).toBe(false);
        done();
      }, 50);
    });
  });

  describe('isWorkspaceGroupAdmin', () => {
    it('should return false when user has no workspaces', () => {
      service.authData = {
        ...AppService.defaultAuthData,
        workspaces: []
      };
      expect(service.isWorkspaceGroupAdmin(1)).toBe(false);
    });

    it('should return true when user is admin of workspace group', () => {
      service.authData = {
        ...AppService.defaultAuthData,
        workspaces: [{
          id: 1,
          name: 'Group 1',
          isAdmin: true,
          workspaces: [{
            id: 100,
            name: 'Workspace 100',
            userAccessLevel: 2
          }]
        }]
      };
      expect(service.isWorkspaceGroupAdmin(100)).toBe(true);
    });

    it('should return false when user is not admin of workspace group', () => {
      service.authData = {
        ...AppService.defaultAuthData,
        workspaces: [{
          id: 1,
          name: 'Group 1',
          isAdmin: false,
          workspaces: [{
            id: 200,
            name: 'Workspace 200',
            userAccessLevel: 1
          }]
        }]
      };
      expect(service.isWorkspaceGroupAdmin(200)).toBe(false);
    });

    it('should return false for non-existent workspace', () => {
      service.authData = {
        ...AppService.defaultAuthData,
        workspaces: [{
          id: 1,
          name: 'Group 1',
          isAdmin: true,
          workspaces: [{
            id: 300,
            name: 'Workspace 300',
            userAccessLevel: 2
          }]
        }]
      };
      expect(service.isWorkspaceGroupAdmin(999)).toBe(false);
    });
  });

  describe('addErrorMessage', () => {
    it('should add error message when not disabled', () => {
      const error: AppHttpError = {
        id: 0,
        status: 500,
        message: 'Test message',
        method: 'GET',
        urlWithParams: '/test'
      };

      service.addErrorMessage(error);
      expect(service.errorMessages.length).toBe(1);
      expect(service.errorMessages[0].message).toBe('Test message');
    });

    it('should not add error message when disabled', () => {
      service.errorMessagesDisabled = true;
      const error: AppHttpError = {
        id: 0,
        status: 500,
        message: 'Test message',
        method: 'GET',
        urlWithParams: '/test'
      };

      service.addErrorMessage(error);
      expect(service.errorMessages.length).toBe(0);
    });

    it('should combine messages for errors with same status', () => {
      const error1: AppHttpError = {
        id: 0,
        status: 404,
        message: 'Message 1',
        method: 'GET',
        urlWithParams: '/test1'
      };
      const error2: AppHttpError = {
        id: 0,
        status: 404,
        message: 'Message 2',
        method: 'GET',
        urlWithParams: '/test2'
      };

      service.addErrorMessage(error1);
      service.addErrorMessage(error2);

      expect(service.errorMessages.length).toBe(1);
      expect(service.errorMessages[0].message).toBe('Message 1; Message 2');
    });

    describe('errors with different statuses', () => {
      const errorOf = (status: number, message: string): AppHttpError => ({
        id: 0, status, message, method: 'GET', urlWithParams: '/test'
      });

      it.each([
        [502, 503],
        [406, 413]
      ])('should combine %i and %i, which show the same text (#2337)', (firstStatus, secondStatus) => {
        service.addErrorMessage(errorOf(firstStatus, 'Message 1'));
        service.addErrorMessage(errorOf(secondStatus, 'Message 2'));

        expect(service.errorMessages.length).toBe(1);
        expect(service.errorMessages[0].message).toBe('Message 1; Message 2');
      });

      it('should keep errors with different texts apart', () => {
        service.addErrorMessage(errorOf(500, 'Message 1'));
        service.addErrorMessage(errorOf(502, 'Message 2'));

        expect(service.errorMessages.map(error => error.message)).toEqual(['Message 1', 'Message 2']);
      });
    });

    it('should increment errorMessageCounter for new errors', () => {
      const initialCounter = service.errorMessageCounter;
      const error: AppHttpError = {
        id: 0,
        status: 500,
        message: 'Test message',
        method: 'GET',
        urlWithParams: '/test'
      };

      service.addErrorMessage(error);
      expect(service.errorMessageCounter).toBe(initialCounter + 1);
    });

    it('should assign id to error message', () => {
      const error: AppHttpError = {
        id: 0,
        status: 500,
        message: 'Test message',
        method: 'GET',
        urlWithParams: '/test'
      };

      service.addErrorMessage(error);
      expect(service.errorMessages[0].id).toBeGreaterThan(0);
    });
  });

  describe('removeErrorMessage', () => {
    it('should remove error message by id', () => {
      const error1: AppHttpError = {
        id: 1,
        status: 404,
        message: 'Message 1',
        method: 'GET',
        urlWithParams: '/test1'
      };
      const error2: AppHttpError = {
        id: 2,
        status: 500,
        message: 'Message 2',
        method: 'GET',
        urlWithParams: '/test2'
      };

      service.errorMessages = [error1, error2];
      service.removeErrorMessage(error1);

      expect(service.errorMessages.length).toBe(1);
      expect(service.errorMessages[0].id).toBe(2);
    });

    it('should do nothing if error id not found', () => {
      const error1: AppHttpError = {
        id: 1,
        status: 404,
        message: 'Message 1',
        method: 'GET',
        urlWithParams: '/test1'
      };
      const error2: AppHttpError = {
        id: 999,
        status: 500,
        message: 'Message 2',
        method: 'GET',
        urlWithParams: '/test2'
      };

      service.errorMessages = [error1];
      service.removeErrorMessage(error2);

      expect(service.errorMessages.length).toBe(1);
      expect(service.errorMessages[0].id).toBe(1);
    });
  });
});

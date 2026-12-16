import {
  ComponentFixture, TestBed, fakeAsync, tick
} from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideHttpClient } from '@angular/common/http';
import { of, Subject } from 'rxjs';
import { createMock } from '@golevelup/ts-jest';
import { AppLogoDto } from '@studio-lite-lib/api-dto';
import { environment } from '../../../../../environments/environment';
import { AppLogoComponent } from './app-logo.component';
import { BackendService as ReadBackendService } from '../../../../services/backend.service';
import { BackendService as WriteBackendService } from '../../services/backend.service';

describe('AppLogoComponent', () => {
  let component: AppLogoComponent;
  let fixture: ComponentFixture<AppLogoComponent>;
  let readBackendService: jest.Mocked<ReadBackendService>;
  let writeBackendService: jest.Mocked<WriteBackendService>;
  let snackBar: jest.Mocked<MatSnackBar>;
  let translateService: TranslateService;

  beforeEach(async () => {
    const readBackendServiceMock = {
      getAppLogo: jest.fn()
    };

    const writeBackendServiceMock = {
      setAppLogo: jest.fn()
    };

    const snackBarMock = {
      open: jest.fn()
    };

    await TestBed.configureTestingModule({
      imports: [
        AppLogoComponent,
        TranslateModule.forRoot(),
        ReactiveFormsModule,
        MatIconModule,
        MatFormFieldModule,
        MatInputModule,
        MatTooltipModule
      ],
      providers: [
        provideHttpClient(),
        { provide: ReadBackendService, useValue: readBackendServiceMock },
        { provide: WriteBackendService, useValue: writeBackendServiceMock },
        { provide: MatSnackBar, useValue: snackBarMock },
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        }
      ]
    }).compileComponents();

    readBackendService = TestBed.inject(ReadBackendService) as jest.Mocked<ReadBackendService>;
    writeBackendService = TestBed.inject(WriteBackendService) as jest.Mocked<WriteBackendService>;
    snackBar = TestBed.inject(MatSnackBar) as jest.Mocked<MatSnackBar>;
    translateService = TestBed.inject(TranslateService);

    readBackendService.getAppLogo.mockReturnValue(of({
      data: 'data:image/png;base64,test',
      bodyBackground: '#ffffff',
      boxBackground: '#f0f0f0'
    }));

    fixture = TestBed.createComponent(AppLogoComponent);
    component = fixture.componentInstance;
  });

  // Saving replaces the stored logo and colours; a form without them would offer empty ones (#1969).
  describe('the form before and after logo and colours are loaded', () => {
    const notLoaded = (): HTMLElement | null => fixture.nativeElement
      .querySelector('[data-cy="admin-app-logo-not-loaded"]');
    const save = (): HTMLElement | null => fixture.nativeElement
      .querySelector('[data-cy="admin-app-logo-save-button"]');

    it('should be shown only once logo and colours have arrived', () => {
      const appLogo = new Subject<AppLogoDto | null | false>();
      readBackendService.getAppLogo.mockReturnValue(appLogo);
      component.updateFormFields();
      fixture.detectChanges();

      expect(save()).toBeNull();
      expect(notLoaded()).toBeNull();

      appLogo.next(null);
      fixture.detectChanges();

      expect(save()).not.toBeNull();
    });

    it('should give way to a hint when logo and colours could not be loaded', () => {
      readBackendService.getAppLogo.mockReturnValue(of(false));
      component.updateFormFields();
      fixture.detectChanges();

      expect(notLoaded()).not.toBeNull();
      expect(save()).toBeNull();
    });
  });

  it('should update form fields with loaded data', done => {
    fixture.detectChanges();
    setTimeout(() => {
      expect(component.logoImageBase64).toBe('data:image/png;base64,test');
      expect(component.configForm.get('bodyBackground')?.value).toBe('#ffffff');
      expect(component.configForm.get('boxBackground')?.value).toBe('#f0f0f0');
      done();
    }, 100);
  });

  it('should set dataChanged flag when form values change', done => {
    fixture.detectChanges();
    setTimeout(() => {
      component.dataChanged = false;
      component.configForm.get('bodyBackground')?.setValue('#000000');
      setTimeout(() => {
        expect(component.dataChanged).toBe(true);
        done();
      }, 50);
    }, 100);
  });

  it('should save logo data successfully', done => {
    writeBackendService.setAppLogo.mockReturnValue(of(true));
    fixture.detectChanges();

    setTimeout(() => {
      component.dataChanged = true;
      component.logoImageBase64 = 'data:image/png;base64,newtest';
      component.saveData();

      expect(writeBackendService.setAppLogo).toHaveBeenCalledWith({
        data: 'data:image/png;base64,newtest',
        bodyBackground: '#ffffff',
        boxBackground: '#f0f0f0'
      });
      setTimeout(() => {
        expect(snackBar.open).toHaveBeenCalledWith(
          expect.any(String),
          '',
          { duration: 3000 }
        );
        expect(component.dataChanged).toBe(false);
        done();
      }, 50);
    }, 100);
  });

  it('should show error message when save fails', done => {
    writeBackendService.setAppLogo.mockReturnValue(of(false));
    fixture.detectChanges();

    setTimeout(() => {
      component.saveData();

      expect(writeBackendService.setAppLogo).toHaveBeenCalled();
      setTimeout(() => {
        expect(snackBar.open).toHaveBeenCalledWith(
          expect.any(String),
          expect.any(String),
          { duration: 3000 }
        );
        done();
      }, 50);
    }, 100);
  });

  it('should remove logo image', () => {
    component.logoImageBase64 = 'data:image/png;base64,test';
    component.dataChanged = false;
    component.removeLogoImg();
    expect(component.logoImageBase64).toBe('');
    expect(component.dataChanged).toBe(true);
  });

  it('should validate file size on imgFileChange', () => {
    const translateSpy = jest.spyOn(translateService, 'instant').mockReturnValue('File too large');

    const largeFile = new File(['x'.repeat(21000000)], 'large.png', { type: 'image/png' });
    const event = {
      target: {
        files: [largeFile]
      }
    } as unknown as Event;

    component.imgFileChange(event);
    expect(component.imageError).toBeTruthy();
    // the limit in MB, not 20971.52 (#2538)
    expect(translateSpy).toHaveBeenCalledWith('logo.image-too-large', { maxSize: 20 });
  });

  it('should validate file type on imgFileChange', () => {
    const translateSpy = jest.spyOn(translateService, 'instant').mockReturnValue('Invalid type');

    const invalidFile = new File(['test'], 'test.txt', { type: 'text/plain' });
    const event = {
      target: {
        files: [invalidFile]
      }
    } as unknown as Event;

    component.imgFileChange(event);
    expect(component.imageError).toBeTruthy();
    expect(translateSpy).toHaveBeenCalledWith('logo.allowed-image-types', expect.any(Object));
  });

  // An image beyond only one of the two limits was taken (#1964).
  describe('the size of a logo image', () => {
    const dataUrl = 'data:image/png;base64,logo';

    afterEach(() => jest.restoreAllMocks());

    const chooseImage = (width: number, height: number): void => {
      const reader = createMock<FileReader>();
      reader.readAsDataURL.mockImplementation(() => reader.onload?.call(
        reader,
        createMock<ProgressEvent<FileReader>>({ target: createMock<FileReader>({ result: dataUrl }) })
      ));
      jest.spyOn(window, 'FileReader').mockReturnValue(reader);
      const image = createMock<HTMLImageElement>();
      jest.spyOn(window, 'Image').mockReturnValue(image);
      const file = new File(['logo'], 'logo.png', { type: 'image/png' });

      component.imgFileChange(createMock<Event>({
        target: createMock<HTMLInputElement>({ files: createMock<FileList>({ 0: file, length: 1 }) })
      }));
      image.onload?.call(image, createMock<Event>({ currentTarget: createMock<HTMLImageElement>({ width, height }) }));
    };

    it.each([
      ['too wide', 30000, 100],
      ['too high', 100, 20000]
    ])('should refuse an image only %s', (_, width, height) => {
      chooseImage(width, height);

      expect(component.imageError).toBe('logo.not-allowed-image-size');
      expect(component.logoImageBase64).not.toBe(dataUrl);
    });

    it('should take an image within both limits', () => {
      chooseImage(100, 100);

      expect(component.imageError).toBeNull();
      expect(component.logoImageBase64).toBe(dataUrl);
    });
  });

  it('should handle empty file input', () => {
    const event = {
      target: {
        files: null
      }
    } as unknown as Event;

    component.imageError = 'previous error';
    component.imgFileChange(event);
    expect(component.imageError).toBeNull();
  });

  // #2094: what is entered while the save is under way was not sent, and a second save waits
  it('keeps an entry made while saving unsaved and does not save twice meanwhile', fakeAsync(() => {
    const answer = new Subject<boolean>();
    writeBackendService.setAppLogo.mockReturnValue(answer);
    fixture.detectChanges();
    tick(100);
    component.configForm.get('bodyBackground')?.setValue('#000000');
    component.saveData();
    component.logoImageBase64 = 'data:image/png;base64,danach';
    component.saveData();
    answer.next(true);

    expect(writeBackendService.setAppLogo).toHaveBeenCalledTimes(1);
    expect(component.dataChanged).toBe(true);
  }));
});

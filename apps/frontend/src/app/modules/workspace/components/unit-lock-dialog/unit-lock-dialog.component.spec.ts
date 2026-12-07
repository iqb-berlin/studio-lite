import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { UnitLockDialogComponent } from './unit-lock-dialog.component';

describe('UnitLockDialogComponent', () => {
  let fixture: ComponentFixture<UnitLockDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UnitLockDialogComponent, TranslateModule.forRoot()],
      providers: [{
        provide: MAT_DIALOG_DATA,
        useValue: {
          unitId: 7, userName: 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession: false
        }
      }]
    }).compileComponents();
    fixture = TestBed.createComponent(UnitLockDialogComponent);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });
});

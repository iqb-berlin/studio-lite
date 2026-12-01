import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import { UnitCheckLevelIconComponent, UnitCheckSign } from './unit-check-level-icon.component';

describe('UnitCheckLevelIconComponent', () => {
  let fixture: ComponentFixture<UnitCheckLevelIconComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UnitCheckLevelIconComponent, TranslateModule.forRoot()]
    }).compileComponents();
    fixture = TestBed.createComponent(UnitCheckLevelIconComponent);
  });

  // only the error is filled; the sign alone tells the level to a screen reader, and pointing at it explains it
  it.each([
    ['error', 'report'],
    ['warning', 'warning_amber'],
    ['hint', 'info_outline']
  ] as [UnitCheckSign, string][])('shows %s as %s, named and explained (#2263)', (level, icon) => {
    fixture.componentRef.setInput('level', level);
    fixture.detectChanges();

    const sign = fixture.debugElement.query(By.directive(MatTooltip));
    expect(sign.nativeElement.textContent.trim()).toBe(icon);
    // MatIcon hides an icon from screen readers unless told otherwise
    expect(sign.nativeElement.getAttribute('aria-hidden')).toBe('false');
    expect(sign.nativeElement.getAttribute('aria-label')).toBe(`unit-check.level.${level}`);
    expect(sign.injector.get(MatTooltip).message).toBe(`unit-check.level-explained.${level}`);
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateModule } from '@ngx-translate/core';
import { WorkspaceReportsComponent } from './workspace-reports.component';
import { WorkspaceService } from '../../services/workspace.service';

@Component({ template: '' })
class ReportStubComponent {}

describe('WorkspaceReportsComponent', () => {
  const codingShown = signal(true);
  const settingsLoaded = signal(true);

  const toggles = (root: HTMLElement): HTMLElement[] => Array.from(root.querySelectorAll('mat-button-toggle'));
  const names = (root: HTMLElement): string[] => toggles(root).map(toggle => toggle.getAttribute('data-cy') ?? '');
  const chosen = (root: HTMLElement): string[] => toggles(root)
    .filter(toggle => toggle.classList.contains('mat-button-toggle-checked'))
    .map(toggle => toggle.getAttribute('data-cy') ?? '');

  beforeEach(async () => {
    codingShown.set(true);
    settingsLoaded.set(true);
    await TestBed.configureTestingModule({
      imports: [WorkspaceReportsComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([{
          path: 'reports',
          component: WorkspaceReportsComponent,
          children: ['metadata', 'coding', 'codebook'].map(path => ({ path, component: ReportStubComponent }))
        }]),
        { provide: WorkspaceService, useValue: { codingShown, settingsLoaded } }
      ]
    }).compileComponents();
  });

  it('should leave out the coding report where the units are not coded', () => {
    const fixture: ComponentFixture<WorkspaceReportsComponent> = TestBed.createComponent(WorkspaceReportsComponent);
    fixture.detectChanges();
    expect(names(fixture.nativeElement))
      .toEqual(['workspace-reports-metadata', 'workspace-reports-coding', 'workspace-reports-codebook']);

    codingShown.set(false);
    fixture.detectChanges();

    expect(names(fixture.nativeElement)).toEqual(['workspace-reports-metadata', 'workspace-reports-codebook']);
  });

  // under none of the switches, it showed what the workspace does not do: once its settings say so (#2478)
  it('should show the metadata instead of the coding report where the units are not coded', async () => {
    settingsLoaded.set(false);
    codingShown.set(false);
    const harness = await RouterTestingHarness.create('/reports/coding');
    expect(TestBed.inject(Router).url).toBe('/reports/coding');

    settingsLoaded.set(true);
    harness.detectChanges();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/reports/metadata');
  });

  it('should show the report of the address as chosen, and open another', async () => {
    const harness = await RouterTestingHarness.create('/reports/codebook');
    const root = harness.routeNativeElement as HTMLElement;
    expect(chosen(root)).toEqual(['workspace-reports-codebook']);

    root.querySelector<HTMLElement>('[data-cy="workspace-reports-metadata"] button')?.click();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/reports/metadata');
    expect(chosen(root)).toEqual(['workspace-reports-metadata']);

    // as the browser's back does
    await harness.navigateByUrl('/reports/coding');
    harness.detectChanges();

    expect(chosen(root)).toEqual(['workspace-reports-coding']);
  });
});

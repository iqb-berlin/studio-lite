import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { WorkspaceReportsComponent } from './workspace-reports.component';
import { WorkspaceService } from '../../services/workspace.service';

describe('WorkspaceReportsComponent', () => {
  let fixture: ComponentFixture<WorkspaceReportsComponent>;
  const codingShown = signal(true);

  const tabs = (): string[] => {
    fixture.detectChanges();
    return Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('[mat-tab-link]'))
      .map(tab => tab.getAttribute('data-cy') ?? '');
  };

  beforeEach(async () => {
    codingShown.set(true);
    await TestBed.configureTestingModule({
      imports: [WorkspaceReportsComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), { provide: WorkspaceService, useValue: { codingShown } }]
    }).compileComponents();
    fixture = TestBed.createComponent(WorkspaceReportsComponent);
  });

  it('should leave out the coding report where the units are not coded', () => {
    expect(tabs()).toEqual(['workspace-reports-metadata', 'workspace-reports-coding', 'workspace-reports-codebook']);

    codingShown.set(false);

    expect(tabs()).toEqual(['workspace-reports-metadata', 'workspace-reports-codebook']);
  });
});

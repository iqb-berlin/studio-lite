import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { WorkspacePageComponent } from './workspace-page.component';

@Component({
  template: `
    <studio-lite-workspace-page heading="Seite" [leave]="leave">
      <span pageTitle class="beside-title">Filter</span>
      <p class="page-content">Inhalt</p>
      <button pageActions class="page-action">Speichern</button>
    </studio-lite-workspace-page>`,
  imports: [WorkspacePageComponent]
})
class PageHostComponent {
  leave = jest.fn(() => Promise.resolve(true));
}

describe('WorkspacePageComponent', () => {
  let fixture: ComponentFixture<PageHostComponent>;
  const find = (selector: string): HTMLElement | null => fixture.nativeElement.querySelector(selector);

  const create = (dialogRef?: Partial<MatDialogRef<unknown>>) => {
    TestBed.configureTestingModule({
      imports: [PageHostComponent, TranslateModule.forRoot()],
      providers: dialogRef ? [{ provide: MatDialogRef, useValue: dialogRef }] : []
    });
    fixture = TestBed.createComponent(PageHostComponent);
    fixture.detectChanges();
  };

  it('should be a heading over the page, with what stands beside it and the page\'s buttons, as a tab', () => {
    create();

    expect(find('.workspace-page h2')?.textContent?.trim()).toBe('Seite');
    expect(find('.workspace-page-head .beside-title')).not.toBeNull();
    expect(find('.workspace-page-body .page-content')).not.toBeNull();
    expect(find('.workspace-page-actions .page-action')).not.toBeNull();
    expect(find('[data-cy="workspace-page-close"]')).toBeNull();
  });

  describe('in a dialog', () => {
    let dialogRef: Partial<MatDialogRef<unknown>> & { close: jest.Mock };

    beforeEach(() => {
      dialogRef = { close: jest.fn() };
      create(dialogRef);
    });

    it('should be the dialog\'s title, content and buttons, the page\'s beside "Schließen"', () => {
      expect(find('h1[mat-dialog-title]')?.textContent?.trim()).toBe('Seite');
      expect(find('.workspace-page-head .beside-title')).not.toBeNull();
      expect(find('mat-dialog-content .page-content')).not.toBeNull();
      expect(find('mat-dialog-actions .page-action')).not.toBeNull();
      expect(find('mat-dialog-actions [data-cy="workspace-page-close"]')).not.toBeNull();
      expect(find('.workspace-page')).toBeNull();
    });

    // closed at once, the dialog would lose what is not saved
    it('should ask the page before "Schließen" closes it, and stay when it says no', async () => {
      fixture.componentInstance.leave.mockResolvedValueOnce(false).mockResolvedValueOnce(true);

      find('[data-cy="workspace-page-close"]')?.click();
      await fixture.whenStable();
      expect(fixture.componentInstance.leave).toHaveBeenCalledTimes(1);
      expect(dialogRef.close).not.toHaveBeenCalled();

      find('[data-cy="workspace-page-close"]')?.click();
      await fixture.whenStable();
      expect(dialogRef.close).toHaveBeenCalledTimes(1);
    });
  });
});

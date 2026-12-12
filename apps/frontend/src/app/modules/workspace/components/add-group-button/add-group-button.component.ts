import { Component, EventEmitter, Output } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { InputTextComponent } from '../../../../components/input-text/input-text.component';
import { WorkspaceService } from '../../services/workspace.service';

/** Asks for the name of a new unit group; the group management checks and saves it. */
@Component({
  selector: 'studio-lite-add-group-button',
  templateUrl: './add-group-button.component.html',
  styleUrls: ['./add-group-button.component.scss'],
  imports: [MatIconButton, MatIcon, MatTooltip, TranslateModule]
})
export class AddGroupButtonComponent {
  @Output() groupAdded: EventEmitter<string> = new EventEmitter<string>();

  constructor(
    private dialog: MatDialog,
    private translateService: TranslateService
  ) {}

  addGroup() {
    const dialogRef = this.dialog.open(InputTextComponent, {
      width: '500px',
      data: {
        title: this.translateService.instant('workspace.new-unit-group'),
        default: '',
        okButtonLabel: this.translateService.instant('save'),
        prompt: this.translateService.instant('workspace.group-name'),
        maxLength: WorkspaceService.unitGroupNameMaxLength
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (typeof result === 'string') {
        this.groupAdded.emit(result || '');
      }
    });
  }
}

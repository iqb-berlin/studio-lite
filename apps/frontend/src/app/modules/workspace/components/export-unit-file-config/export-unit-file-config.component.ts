import {
  Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, signal
} from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { VeronaModuleFactory } from '@studio-lite/shared-code';
import { UnitExportContentsDto } from '@studio-lite-lib/api-dto';
import { TranslateModule } from '@ngx-translate/core';
import { FormsModule } from '@angular/forms';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatCard } from '@angular/material/card';
import { MatRadioButton, MatRadioGroup } from '@angular/material/radio';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { WorkspaceService } from '../../services/workspace.service';
import { ModuleService } from '../../../../services/module.service';
import {
  canAddWidgets, ExportFileSelection, ExportFileState, ExportFormat, getExportFileSelection, getExportFileStates
} from '../../utils/export-file-options.utils';

/**
 * The file half of the export dialog: the format (XML or JSON) and what travels with the units --
 * players, widgets and the optional files (metadata, items, coding scheme, comments, rich notes).
 *
 * The optional files follow the chosen units: a file is offered and checked once one of them has
 * content for it, and locked with a hint while none has ({@link getExportFileStates}). The widgets
 * are offered the same way, but like the players only added when asked for ({@link canAddWidgets}).
 *
 * Units without a player are named here, because an export that is meant to run elsewhere is
 * incomplete without one. The player is checked against the whole workspace, not the chosen units.
 */
@Component({
  selector: 'studio-lite-export-unit-file-config',
  templateUrl: './export-unit-file-config.component.html',
  styleUrls: ['./export-unit-file-config.component.scss'],
  imports: [MatCheckbox, FormsModule, TranslateModule, MatCard, MatRadioGroup, MatRadioButton]
})
export class ExportUnitFileConfigComponent implements OnInit, OnChanges, OnDestroy {
  unitsWithOutPlayer: number[] = [];
  enablePlayerOption = true;
  protected readonly enableWidgetOption = signal(true);
  // Held here and only reported to the dialog: the box is unchecked while the dialog is checked for
  // changes, and a value bound back from the dialog would change under Angular's check (#2435)
  protected readonly addWidgets = signal(false);
  fileStates: ExportFileState[] = [];
  @Input() exportFormat: ExportFormat = 'json';
  @Input() selectedUnitIds: number[] = [];
  @Input() addPlayers!: boolean;
  @Output() exportFormatChange = new EventEmitter<ExportFormat>();
  @Output() addPlayersChange: EventEmitter<boolean> = new EventEmitter<boolean>();
  @Output() addWidgetsChange = new EventEmitter<boolean>();
  @Output() fileSelectionChange = new EventEmitter<ExportFileSelection>();
  @Output() unitsWithOutPlayerChange = new EventEmitter<number[]>();
  // Units of the workspace whose export would go wrong, asked with the export contents: an id written
  // twice (#2119), or a coding the schemer rejects (#2135). null when the contents could not be read,
  // so that a failed check is not taken for a passed one
  @Output() exportProblemsChange = new EventEmitter<UnitExportContentsDto[] | null>();

  // undefined until the answer arrives; null when the request failed
  private exportContents: UnitExportContentsDto[] | null | undefined;
  private ngUnsubscribe = new Subject<void>();

  constructor(
    public workspaceService: WorkspaceService,
    private moduleService: ModuleService,
    private backendService: WorkspaceBackendService
  ) {}

  ngOnInit(): void {
    this.backendService.getUnitExportContents(
      this.workspaceService.selectedWorkspaceId
    ).pipe(takeUntil(this.ngUnsubscribe)).subscribe(exportContents => {
      this.exportContents = exportContents;
      this.checkPlayers(exportContents ?? []);
      this.exportProblemsChange.emit(exportContents
        ?.filter(contents => !!contents.variableIdConflicts?.length || !!contents.schemeProblems?.length) ?? null);
      this.updateFileStates();
    });
  }

  ngOnChanges(): void {
    this.updateFileStates();
  }

  setAddWidgets(checked: boolean): void {
    this.addWidgets.set(checked);
    this.addWidgetsChange.emit(checked);
  }

  setFileChecked(state: ExportFileState, checked: boolean): void {
    this.fileStates = this.fileStates
      .map(fileState => (fileState === state ? { ...fileState, checked } : fileState));
    this.fileSelectionChange.emit(getExportFileSelection(this.fileStates));
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  // A unit is without player when it names none or one that is not installed. Read with the export
  // contents: a request of its own loaded every unit of the workspace in full for it (#2288).
  private checkPlayers(units: UnitExportContentsDto[]): void {
    const installed = Object.keys(this.moduleService.players);
    this.unitsWithOutPlayer = units
      .filter(unit => !unit.player || !VeronaModuleFactory.isValid(unit.player, installed))
      .map(unit => unit.unitId);
    this.enablePlayerOption = this.unitsWithOutPlayer.length < units.length;
  }

  // Until the contents are known no box is offered and nothing is emitted, so the settings keep
  // their defaults instead of a selection made without knowing what the units hold.
  private updateFileStates(): void {
    if (this.exportContents === undefined) return;
    this.fileStates = getExportFileStates(
      this.exportFormat,
      this.selectedUnitIds,
      this.exportContents,
      this.fileStates
    );
    this.fileSelectionChange.emit(getExportFileSelection(this.fileStates));
    this.enableWidgetOption.set(canAddWidgets(this.selectedUnitIds, this.exportContents));
    if (!this.enableWidgetOption() && this.addWidgets()) this.setAddWidgets(false);
  }
}

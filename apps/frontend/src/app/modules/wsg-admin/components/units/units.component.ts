import {
  AfterViewInit, Component, OnDestroy, OnInit, ViewChild, signal
} from '@angular/core';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { UnitInViewDto, UnitLockDto } from '@studio-lite-lib/api-dto';
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef, MatHeaderRow, MatHeaderRowDef, MatRow, MatRowDef,
  MatTable
} from '@angular/material/table';
import { FormsModule } from '@angular/forms';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatPaginator } from '@angular/material/paginator';
import { MatIcon } from '@angular/material/icon';
import { MatIconButton } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';
import { Subject, takeUntil } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BytesPipe, ConfirmDialogComponent, ConfirmDialogData } from '@studio-lite-lib/iqb-components';
import { BackendService } from '../../services/backend.service';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';
import { I18nService } from '../../../../services/i18n.service';
import { WsgAdminService } from '../../services/wsg-admin.service';
import { DeleteDialogComponent } from '../../../../components/delete-dialog/delete-dialog.component';
import { AppService } from '../../../../services/app.service';
import { IncludePipe } from '../../../../pipes/include.pipe';
import { TextSortTableDataSource } from '../../../../models/text-sort-table-data-source.class';
import { UnitLockHolderPipe } from '../../../../pipes/unit-lock-holder.pipe';
import { UnitLockKind, UnitLockKindPipe } from '../../pipes/unit-lock-kind.pipe';
import { unitLockOf, UnitLockOfPipe } from '../../pipes/unit-lock-of.pipe';

@Component({
  selector: 'studio-lite-units',
  templateUrl: './units.component.html',
  styleUrls: ['./units.component.scss'],

  imports: [
    MatTable, MatSort, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatSortHeader,
    MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow, FormsModule, TranslateModule, SearchFilterComponent, RouterLink,
    DatePipe, MatPaginator, MatTooltip, MatIcon, MatIconButton, IncludePipe, BytesPipe, UnitLockOfPipe,
    UnitLockKindPipe, UnitLockHolderPipe
  ]
})

export class UnitsComponent implements OnInit, AfterViewInit, OnDestroy {
  private ngUnsubscribe = new Subject<void>();
  dataSource = new TextSortTableDataSource<UnitInViewDto>([]);
  /** Who edits which unit of the group (#2416). */
  readonly locks = signal<UnitLockDto[]>([]);
  /** Tells the admin's own locks from those of others (#2445). */
  protected readonly ownUserId: number;

  /** Who edits the unit, said in the lock's tooltip: another person, or the admin in this or another browser. */
  protected readonly lockTooltips: Record<UnitLockKind, string> = {
    'other-person': 'unit-lock.held-by',
    'this-browser': 'wsg-admin.unit-lock-held-this-browser',
    'other-browser': 'wsg-admin.unit-lock-held-other-browser'
  };

  /** What the confirmation asks before the editing is taken, for each kind of lock. */
  private static readonly REVOKE_QUESTIONS: Record<UnitLockKind, string> = {
    'other-person': 'wsg-admin.revoke-unit-lock-question',
    'this-browser': 'wsg-admin.revoke-unit-lock-question-this-browser',
    'other-browser': 'wsg-admin.revoke-unit-lock-question-other-browser'
  };

  displayedColumns: string[] = [
    'id',
    'key',
    'name',
    'lock',
    'workspaceId',
    'workspaceName',
    'lastChangedDefinition',
    'lastChangedDefinitionUser',
    'definitionSize',
    'lastChangedMetadata',
    'lastChangedMetadataUser',
    'lastChangedScheme',
    'lastChangedSchemeUser',
    'delete'
  ];

  restrictedColumns = ['id', 'key', 'lock', 'delete', 'workspaceId'];

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  constructor(private backendService: BackendService,
              private wsgAdminService: WsgAdminService,
              public i18nService: I18nService,
              private translateService: TranslateService,
              private snackBar: MatSnackBar,
              private appService: AppService,
              private dialog: MatDialog) {
    this.ownUserId = appService.authData.userId;
  }

  ngOnInit(): void {
    setTimeout(() => {
      this.updateUnits();
      this.updateLocks();
    });
  }

  private updateUnits(): void {
    this.appService.dataLoading = true;
    this.backendService
      .getAllUnitsForGroup(this.wsgAdminService.selectedWorkspaceGroupId.value)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(units => {
        this.appService.dataLoading = false;
        if (Array.isArray(units)) {
          this.dataSource.data = units;
        }
      });
  }

  /** Sorted by the lock column, the rows move with the locks. */
  private updateLocks(): void {
    this.backendService
      .getUnitLocksForGroup(this.wsgAdminService.selectedWorkspaceGroupId.value)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(locks => {
        this.locks.set(locks);
        if (this.sort?.active === 'lock') this.dataSource.data = [...this.dataSource.data];
      });
  }

  ngAfterViewInit(): void {
    const valueOf = this.dataSource.sortingDataAccessor;
    this.dataSource.sortingDataAccessor = (unit, column) => (
      column === 'lock' ? this.lockedSince(unit.id) : valueOf(unit, column)
    );
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  /**
   * The oldest lock first, as the one forgotten longest is the one looked for -- the admin's own as well
   * (#2445) --, and the units nobody edits last (#2416): with ten rows a page, a lock on page 7 would be found by
   * nobody.
   */
  private lockedSince(unitId: number): number {
    const lock = unitLockOf(unitId, this.locks());
    return lock ? new Date(lock.acquiredAt).getTime() : Number.MAX_SAFE_INTEGER;
  }

  private delete(workspaceId: number, unitId: number) {
    this.backendService.deleteWorkspaceUnit(workspaceId, unitId)
      .pipe(
        takeUntil(this.ngUnsubscribe)
      )
      .subscribe(
        isOk => {
          if (isOk) {
            this.updateUnits();
            this.snackBar.open(
              this.translateService.instant('wsg-admin.unit-deleted'),
              '',
              { duration: 3000 }
            );
          } else {
            // the server keeps a unit someone edits, who may have begun since the locks were loaded
            this.updateLocks();
            this.snackBar.open(
              this.translateService.instant('wsg-admin.unit-not-deleted'),
              this.translateService.instant('error'),
              { duration: 3000 }
            );
          }
        }
      );
  }

  openDeleteDialog(unit: UnitInViewDto): void {
    this.dialog
      .open(DeleteDialogComponent, {
        width: '400px',
        data: {
          title: this.translateService.instant('wsg-admin.delete-unit'),
          content: this.translateService
            .instant('wsg-admin.delete-unit-question',
              { unitKey: unit.key })
        }
      })
      .afterClosed()
      .pipe(
        takeUntil(this.ngUnsubscribe)
      )
      .subscribe((result: boolean) => {
        if (result) this.delete(unit.workspaceId, unit.id);
      });
  }

  /**
   * Takes the unit from whoever edits it, once asked (#2416). Their changes since their last save are lost,
   * which the question says.
   */
  openRevokeDialog(
    unit: UnitInViewDto,
    holder: { name: string; since: string },
    acquiredAt: Date,
    kind: UnitLockKind
  ): void {
    this.dialog
      .open(ConfirmDialogComponent, {
        width: '400px',
        data: <ConfirmDialogData>{
          title: this.translateService.instant('wsg-admin.revoke-unit-lock'),
          content: this.translateService
            .instant(UnitsComponent.REVOKE_QUESTIONS[kind], { ...holder, unitKey: unit.key }),
          confirmButtonLabel: this.translateService.instant('wsg-admin.revoke-unit-lock-confirm'),
          showCancel: true
        }
      })
      .afterClosed()
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(result => {
        if (result === true) this.revoke(unit, acquiredAt);
      });
  }

  /**
   * Only the lock the dialog named is taken. Given back or taken by another session since the table was loaded,
   * it is gone: the table then shows who edits the unit now, and says so.
   */
  private revoke(unit: UnitInViewDto, acquiredAt: Date): void {
    this.backendService.revokeUnitLock(this.wsgAdminService.selectedWorkspaceGroupId.value, unit.id, acquiredAt)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(revocation => {
        this.updateLocks();
        if (revocation === 'revoked') {
          this.snackBar.open(this.translateService.instant('wsg-admin.unit-lock-revoked'), '', { duration: 3000 });
        }
        if (revocation === 'changed') {
          this.snackBar.open(
            this.translateService.instant('wsg-admin.unit-lock-changed', { unitKey: unit.key }),
            '',
            { duration: 5000 }
          );
        }
      });
  }

  ngOnDestroy(): void {
    // The requests cancelled below cannot take the spinner down any more (#2105)
    this.appService.dataLoading = false;
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}

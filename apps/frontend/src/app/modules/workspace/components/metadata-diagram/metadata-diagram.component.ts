import {
  Component, computed, inject, input, OnDestroy, signal
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatIconButton } from '@angular/material/button';
import { MatOptgroup, MatOption, MatSelect } from '@angular/material/select';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MDProfileEntry } from '@iqbspecs/metadata-profile';
import { TopConcept, UnitMetadataReportDto } from '@studio-lite-lib/api-dto';
import {
  filter, from, map, of, Subject, switchMap, takeUntil, tap
} from 'rxjs';
import { LanguageService } from '../../../../services/language.service';
import { MetadataService } from '../../../metadata/services/metadata.service';
import { WorkspaceService } from '../../services/workspace.service';
import {
  chosenField, DiagramField, diagramFields, DiagramLevel, diagramSubjects
} from '../../utils/diagram-fields.utils';
import { diagramAxis, ONE_PLACE, withoutRareValues } from '../../utils/diagram-axis.utils';
import { categoryColors } from '../../utils/diagram-colors.utils';
import { DiagramCell, diagramGrid, unitLinksOf } from '../../utils/diagram-grid.utils';
import { diagramPoints } from '../../utils/diagram-points.utils';
import { MetadataProfileIds } from '../../utils/metadata-profiles.utils';
import { DiagramBarsComponent } from '../diagram-bars/diagram-bars.component';
import { DiagramBubblesComponent } from '../diagram-bubbles/diagram-bubbles.component';
import { DiagramPieComponent } from '../diagram-pie/diagram-pie.component';
import { DiagramPointsComponent } from '../diagram-points/diagram-points.component';
import { WorkspaceUnitListComponent } from '../workspace-unit-list/workspace-unit-list.component';

type DiagramType = 'bubbles' | 'points' | 'bars' | 'pie';

/** What the address has instead of a field for the Y axis, where only one field is to be shown. */
const NO_FIELD = 'none';
/** As many values as there are colours that can be told apart beside one another. */
const MAX_COLORS = 8;

/** What the diagram asks for. */
interface Wanted {
  unitIds: number[];
  profiles: MetadataProfileIds;
}

interface DiagramSource {
  wanted: Wanted;
  report: UnitMetadataReportDto[];
  profiles: { unit: MDProfileEntry[]; item: MDProfileEntry[] };
  /** the profiles whose fields are missing, as they could not be loaded */
  failedProfiles: string[];
}

/**
 * How the chosen units or their items are spread over the values of one or two fields of their metadata profiles, as
 * a diagram: a view of the metadata report. What it shows is chosen here and kept in the address, so that a link
 * shows the same diagram; what the address names and the workspace does not have gives way to a default.
 * The metadata of all units of the workspace are asked for once, and again each time its unit list is loaded anew, as
 * others may have changed them; choosing other units or another field asks for nothing.
 */
@Component({
  selector: 'studio-lite-metadata-diagram',
  templateUrl: './metadata-diagram.component.html',
  styleUrls: ['./metadata-diagram.component.scss'],
  imports: [
    DiagramBubblesComponent, DiagramPointsComponent, DiagramBarsComponent, DiagramPieComponent,
    MatButtonToggleGroup, MatButtonToggle, MatFormField, MatLabel, MatSelect, MatOptgroup,
    MatOption, MatCheckbox, MatIconButton, MatIcon, MatTooltip, TranslateModule
  ]
})
export class MetadataDiagramComponent implements OnDestroy {
  /** The units to show; null until the choice of them is loaded. */
  readonly unitIds = input.required<number[] | null>();
  readonly workspaceService = inject(WorkspaceService);
  private readonly metadataService = inject(MetadataService);
  private readonly translateService = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);
  readonly language = inject(LanguageService).active.code;
  readonly workspaceId = this.workspaceService.selectedWorkspaceId;
  readonly noField = NO_FIELD;
  readonly types: { name: DiagramType; icon: string }[] = [
    { name: 'bubbles', icon: 'bubble_chart' },
    { name: 'points', icon: 'scatter_plot' },
    { name: 'bars', icon: 'bar_chart' },
    { name: 'pie', icon: 'pie_chart' }
  ];

  private readonly ngUnsubscribe = new Subject<void>();

  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  /** what the diagrams are drawn from; null until it is loaded */
  private readonly source = signal<DiagramSource | null>(null);
  private readonly requestState = signal<'loading' | 'loaded' | 'failed'>('loading');
  /** Without the units of the workspace, nothing can be asked for. */
  readonly state = computed(() => (
    this.requestState() === 'loading' && this.workspaceService.unitListFailed() ? 'failed' : this.requestState()
  ));

  // a new value for each list of units loaded, with the same units as well
  private readonly wanted = computed<Wanted | null>(() => {
    const units = this.workspaceService.currentUnits();
    if (!this.workspaceService.settingsLoaded() || !units) return null;
    return {
      unitIds: units.map(unit => unit.id).sort((a, b) => a - b),
      profiles: this.workspaceService.metadataProfileIds()
    };
  });

  readonly level = computed<DiagramLevel>(() => {
    const shown = this.params().get('show');
    if (shown === 'units' || shown === 'items') return shown;
    const profiles = this.source()?.profiles;
    return profiles && !profiles.unit.length && profiles.item.length ? 'items' : 'units';
  });

  private readonly fields = computed(() => diagramFields(
    this.level(),
    this.source()?.profiles ?? { unit: [], item: [] },
    url => this.conceptsOf(url),
    this.language
  ));

  /** The fields to choose from, under whose they are. */
  readonly fieldGroups = computed(() => [
    { name: 'metadata-diagram.item-fields', fields: this.fields().filter(field => field.key.startsWith('item.')) },
    { name: 'metadata-diagram.unit-fields', fields: this.fields().filter(field => field.key.startsWith('unit.')) }
  ].filter(group => group.fields.length > 0));

  private readonly allSubjects = computed(() => diagramSubjects(
    this.level(),
    this.source()?.report ?? [],
    new Map(Object.values(this.workspaceService.units()).flat().map(unit => [unit.id, unit.name]))
  ));

  private readonly subjects = computed(() => {
    const chosen = new Set(this.unitIds());
    return this.allSubjects().filter(subject => chosen.has(subject.unitId));
  });

  // A field not named is a default by all units, so that the axes stay the same whichever are chosen
  readonly x = computed(() => {
    const yNamed = this.fields().find(field => field.key === this.params().get('y'));
    return chosenField(this.fields(), this.params().get('x'), this.allSubjects(), yNamed);
  });

  /** missing where only one field is to be shown */
  readonly y = computed(() => (this.params().get('y') === NO_FIELD ?
    undefined :
    chosenField(this.fields(), this.params().get('y'), this.allSubjects(), this.x())));

  /** A pie shows one field, bubbles and points two, bars either: the fields chosen decide over the type named. */
  readonly type = computed<DiagramType>(() => {
    const named = this.params().get('type');
    if (named === 'bars') return named;
    if (!this.y()) return 'pie';
    return named === 'points' ? named : 'bubbles';
  });

  readonly xTerms = computed(() => this.params().get('xTerms') === '1');
  readonly yTerms = computed(() => this.params().get('yTerms') === '1');

  /** The profiles whose fields are missing, each with what is to be said about it. */
  readonly warnings = computed(() => (this.source()?.failedProfiles ?? [])
    .map(profileUrl => this.translateService.instant('workspace.profile-not-loaded', { profileUrl })));

  readonly diagram = computed(() => {
    const [x, y, subjects, type] = [this.x(), this.y(), this.subjects(), this.type()];
    if (!x || !subjects.length) return null;
    const axis = (field: DiagramField, terms: boolean, shown = subjects) => diagramAxis(field, shown, {
      terms, language: this.language, noValue: this.translateService.instant('metadata-diagram.no-value')
    });
    const xAxis = axis(x, this.xTerms());
    const yAxis = y ? axis(y, this.yTerms()) : ONE_PLACE;
    const colored = withoutRareValues(
      type === 'pie' ? xAxis : yAxis,
      subjects,
      MAX_COLORS,
      count => this.translateService.instant('metadata-diagram.others', { count })
    );
    const gridOf = () => {
      if (type === 'pie') return diagramGrid(subjects, colored, ONE_PLACE);
      return diagramGrid(subjects, xAxis, type === 'bars' ? colored : yAxis);
    };
    const grid = gridOf();
    const colors = () => {
      const [field, terms] = type === 'pie' || !y ? [x, this.xTerms()] : [y, this.yTerms()];
      return categoryColors(colored, axis(field, terms, this.allSubjects()));
    };
    const several = grid.several ? {
      key: type === 'pie' ? 'metadata-diagram.several-in-pie' : 'metadata-diagram.several',
      params: {
        count: grid.several,
        total: grid.rows.flatMap(row => row.cells).reduce((sum, cell) => sum + cell.subjects.length, 0)
      }
    } : null;
    return {
      type,
      xName: x.name,
      yName: y?.name ?? '',
      grid,
      several,
      points: type === 'points' ? diagramPoints(subjects, xAxis, yAxis, this.language) : null,
      colors: type === 'pie' || y ? colors() : [],
      count: subjects.length,
      countText: `metadata-diagram.count-${this.level()}${subjects.length === 1 ? '-one' : ''}`
    };
  });

  /** Why there is no diagram, once everything is loaded. */
  readonly nothingToShow = computed(() => {
    if (!this.fields().length) return 'metadata-diagram.no-fields';
    if (!this.allSubjects().length) return `metadata-diagram.no-${this.level()}`;
    if (this.subjects().length) return null;
    const chosen = new Set(this.unitIds());
    return this.source()?.report.some(unit => chosen.has(unit.id)) ?
      'metadata-diagram.no-chosen-items' :
      'metadata-diagram.no-chosen-units';
  });

  constructor() {
    // Loading the unit list anew is also how to try again what failed, the report or a profile
    toObservable(this.wanted)
      .pipe(
        filter(wanted => !!wanted),
        // the diagram shown stays until its new metadata are there
        tap(() => { if (this.requestState() === 'failed') this.requestState.set('loading'); }),
        switchMap(wanted => from(
          this.metadataService.loadProfileColumns(wanted.profiles.unit, wanted.profiles.item)
        ).pipe(
          switchMap(failedProfiles => (
            wanted.unitIds.length ? this.metadataService.createMetadataReport(wanted.unitIds) : of([])
          ).pipe(map(report => ({ wanted, failedProfiles, report }))))
        )),
        takeUntil(this.ngUnsubscribe)
      )
      .subscribe(({ wanted, failedProfiles, report }) => {
        // a failed request is false; the interceptor reports the failure (#1994)
        if (!Array.isArray(report)) {
          // the diagram of the same units stays; one of others would be wrong
          const isShown = JSON.stringify(this.source()?.wanted) === JSON.stringify(wanted);
          this.requestState.set(isShown ? 'loaded' : 'failed');
          return;
        }
        this.source.set({
          wanted,
          report,
          profiles: {
            unit: this.metadataService.unitProfileColumns.flatMap(group => group.entries),
            item: this.metadataService.itemProfileColumns.entries ?? []
          },
          failedProfiles
        });
        this.requestState.set('loaded');
      });
  }

  /** Takes a choice into the address. "Back" leaves the report at once rather than undoing each choice. */
  choose(params: Params): void {
    this.router.navigate([], {
      relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge', replaceUrl: true
    });
  }

  /** Takes another type, with the fields it can show: a pie shows only the first, bubbles and points need another. */
  chooseType(type: DiagramType): void {
    if (type === 'pie') {
      this.choose({
        type, x: this.x()?.key, y: NO_FIELD, yTerms: null
      });
      return;
    }
    this.choose({ type, ...(type !== 'bars' && !this.y() && { x: this.x()?.key, y: null }) });
  }

  /**
   * Takes another field for one axis. The other is named along with it: a field the address does not name is a
   * default, which would give way to another one.
   */
  chooseField(axis: 'x' | 'y', key: string): void {
    this.choose({
      x: this.x()?.key, y: this.y()?.key ?? NO_FIELD, [axis]: key, [`${axis}Terms`]: null
    });
  }

  swapAxes(): void {
    this.choose({
      x: this.y()?.key,
      y: this.x()?.key,
      xTerms: this.yTerms() ? 1 : null,
      yTerms: this.xTerms() ? 1 : null
    });
  }

  /** Lists the units behind a place in the diagram. */
  showUnits(cell: DiagramCell): void {
    this.dialog.open(WorkspaceUnitListComponent, {
      data: {
        title: cell.label,
        units: unitLinksOf(cell.subjects, this.translateService.instant('metadata.without-id'))
      }
    });
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  private conceptsOf(vocabularyUrl: string): TopConcept[] {
    return (this.metadataService.vocabularies
      .find(vocabulary => vocabulary.url === vocabularyUrl)?.data?.hasTopConcept ?? []) as TopConcept[];
  }
}

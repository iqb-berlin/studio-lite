import {
  Component, inject, input, OnChanges, OnDestroy, OnInit, output, QueryList, signal, SimpleChanges, ViewChildren
} from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { WorkspaceGroupFullDto, WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { isItemProfileId, toW3idProfileId } from '@studio-lite/shared-code';
import { MatCheckboxChange, MatCheckbox } from '@angular/material/checkbox';
import { MatSelect } from '@angular/material/select';
import { TranslateModule } from '@ngx-translate/core';
import { MatOption } from '@angular/material/core';
import { MatLabel, MatError } from '@angular/material/form-field';
import { MatTooltip } from '@angular/material/tooltip';
import { IncludePipe } from '../../pipes/include.pipe';
import { IsProfileSelectedPipe } from '../../pipes/is-profile-selected.pipe';
import { ModuleService } from '../../services/module.service';
import { BackendService } from '../../modules/admin/services/backend.service';
import { SelectModuleComponent } from '../select-module/select-module.component';
import { MetadataBackendService } from '../../modules/metadata/services/metadata-backend.service';
import { LanguageCodesPipe } from '../../pipes/language-codes.pipe';
import { profileLanguages } from '../../utils/profile-languages.utils';

type Profile = {
  id: string,
  label: string
};

/** A metadata profile of the settings: of the units, or of their items. */
type ProfileKey = 'unitMDProfile' | 'itemMDProfile';

/** The default module of each kind of module. */
const DEFAULT_MODULES: Record<string, 'defaultEditor' | 'defaultPlayer' | 'defaultSchemer'> = {
  editor: 'defaultEditor', player: 'defaultPlayer', schemer: 'defaultSchemer'
};

/**
 * Whether two profile ids name the same profile, in either spelling (#1570). Compared as
 * `IsProfileSelectedPipe` compares them, which decides whether a stored profile is among the group's:
 * what the select shows and what counts as listed cannot disagree. No profile, empty or undefined, is
 * the empty option.
 */
const sameProfile = (a: string | undefined, b: string | undefined): boolean => (
  (a ? toW3idProfileId(a) : '') === (b ? toW3idProfileId(b) : '')
);

/**
 * The settings of a workspace: the default modules its units are opened with, the metadata profiles they are
 * described under, and which views the workspace offers. What is decided here applies to every unit in it.
 * The form edits a copy of the settings it is given and tells every change; whoever holds it saves them: the
 * dialog the group administration and the workspace menu open, or the settings page of the workspace.
 */
@Component({
  selector: 'studio-lite-workspace-settings-form',
  templateUrl: './workspace-settings-form.component.html',
  styleUrls: ['./workspace-settings-form.component.scss'],
  imports: [
    MatLabel, SelectModuleComponent, MatCheckbox, MatError, MatSelect, MatOption, MatTooltip, TranslateModule,
    IncludePipe, IsProfileSelectedPipe, LanguageCodesPipe
  ]
})
export class WorkspaceSettingsFormComponent implements OnChanges, OnInit, OnDestroy {
  private ngUnsubscribe = new Subject<void>();
  private readonly backendService = inject(BackendService);
  private readonly metadataBackendService = inject(MetadataBackendService);
  readonly moduleService = inject(ModuleService);

  /**
   * The settings as stored. The form starts from them, and starts over when they are given anew; the module lists
   * keep their defaults, and a profile the group no longer lists stays offered.
   */
  readonly settings = input.required<WorkspaceSettingsDto>();
  /** The workspace group whose metadata profiles are offered; none for 0. */
  readonly groupId = input.required<number>();
  /** The settings as edited, after every change. */
  readonly settingsChange = output<WorkspaceSettingsDto>();

  // What is edited. The profile selects show and change it directly: a value of their own, loaded apart, showed
  // one profile while another was saved (#2138).
  readonly edited = signal({} as WorkspaceSettingsDto);
  @ViewChildren('moduleSelect') private readonly moduleSelects?: QueryList<SelectModuleComponent>;
  itemMDProfiles: Profile[] = [];
  unitMDProfiles: Profile[] = [];
  /**
   * The languages each profile of the group is complete in, by its id. Read from the profile itself
   * rather than kept with the group's choice, so it follows a profile that is translated later (#2212).
   */
  private readonly profileLanguagesState = signal<Record<string, string[]>>({});
  readonly profileLanguages = this.profileLanguagesState.asReadonly();
  // whether the group's profiles are in: only then can a stored profile be known to be missing from them
  private readonly profilesLoadedState = signal(false);
  readonly profilesLoaded = this.profilesLoadedState.asReadonly();

  readonly sameProfile = sameProfile;

  ngOnChanges(changes: SimpleChanges<WorkspaceSettingsFormComponent>): void {
    if (!changes.settings) return;
    this.edited.set({ ...this.settings() });
    // Given anew -- discarded, or saved -- the module fields kept the module chosen: their binding to the default
    // stored sets nothing while that stays the same.
    this.moduleSelects?.forEach(select => {
      const key = DEFAULT_MODULES[select.moduleType];
      if (key) select.value = this.settings()[key] ?? '';
    });
  }

  ngOnInit(): void {
    // opened from the group administration, nothing may have loaded the modules yet (#2324)
    if (!this.moduleService.listLoaded()) this.moduleService.loadList();
    const workspaceGroupId = this.groupId();
    if (workspaceGroupId) {
      this.backendService.getWorkspaceGroupById(workspaceGroupId)
        .pipe(takeUntil(this.ngUnsubscribe))
        .subscribe((res => {
          this.unitMDProfiles = (
            res && (res as WorkspaceGroupFullDto).settings && (res as WorkspaceGroupFullDto).settings?.profiles
              ?.filter((profile: Profile) => !isItemProfileId(profile.id))
          ) || [];
          this.itemMDProfiles = (
            res && (res as WorkspaceGroupFullDto).settings && (res as WorkspaceGroupFullDto).settings?.profiles
              ?.filter((profile: Profile) => isItemProfileId(profile.id))
          ) || [];
          this.profilesLoadedState.set(!!res);
          this.loadProfileLanguages([...this.unitMDProfiles, ...this.itemMDProfiles]);
        }));
    }
  }

  private loadProfileLanguages(profiles: Profile[]): void {
    profiles.forEach(profile => {
      this.metadataBackendService.getMetadataProfile(profile.id)
        .pipe(takeUntil(this.ngUnsubscribe))
        .subscribe(loaded => {
          if (!loaded || loaded === true) return;
          this.profileLanguagesState.update(languages => ({ ...languages, [profile.id]: profileLanguages(loaded) }));
        });
    });
  }

  // each change a new copy: one told cannot change with the next
  private change(changes: Partial<WorkspaceSettingsDto>): void {
    this.edited.update(edited => ({ ...edited, ...changes }));
    this.settingsChange.emit(this.edited());
  }

  setStableChecked($event: MatCheckboxChange) {
    this.change({ stableModulesOnly: $event.checked });
  }

  selectModule(moduleType: string, newValue: string) {
    const key = DEFAULT_MODULES[moduleType];
    if (key) this.change({ [key]: newValue });
  }

  selectProfile(profile: ProfileKey, id: string | null): void {
    // null, not undefined: JSON drops an undefined key, and the server keeps the stored profile
    this.change({ [profile]: id as string });
  }

  toggleRouteVisibility(route: string, isVisible: boolean): void {
    const hiddenRoutes = this.edited().hiddenRoutes ?? [];
    if (isVisible) {
      this.change({ hiddenRoutes: hiddenRoutes.filter(hidden => hidden !== route) });
    } else if (!hiddenRoutes.includes(route)) {
      this.change({ hiddenRoutes: [...hiddenRoutes, route] });
    }
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}

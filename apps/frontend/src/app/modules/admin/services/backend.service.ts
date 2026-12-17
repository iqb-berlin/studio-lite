import { Injectable, Inject } from '@angular/core';
import { HttpClient, HttpParams, HttpHeaders } from '@angular/common/http';
import { concat, Observable, of } from 'rxjs';
import { catchError, map, toArray } from 'rxjs/operators';
import {
  MissingsProfilesDto,
  ConfigDto,
  AppLogoDto,
  EffectsDto,
  UnitValidationDto,
  CreateUserDto,
  CreateWorkspaceGroupDto,
  UserFullDto,
  UserInListDto,
  AssignedWorkspaceDto,
  WorkspaceGroupFullDto,
  WorkspaceGroupInListDto,
  UnitExportConfigDto,
  WorkspaceFullDto,
  UnitInViewDto,
  UnitItemInViewDto,
  ProfilesRegistryDto,
  UnitRichNoteTagDto,
  WorkspaceReportDto,
  WorkspaceInListDto
} from '@studio-lite-lib/api-dto';
import { ResourcePackageChoice, ResourcePackageGroup } from '@studio-lite/shared-code';
import { succeeded } from '../../../utils/succeeded.utils';
import { withTrimmedEmail } from '../../../utils/email.utils';
import { Profile } from '../../../models/profile.type';

/**
 * Every call the administration area makes: users and their sessions, workspace groups and their
 * admins, the installation-wide settings, and the lists that span the whole installation.
 *
 * One of three backend services with this name -- each area has its own, and this is the
 * administrator's.
 */
@Injectable({
  providedIn: 'root'
})
export class BackendService {
  constructor(
    @Inject('SERVER_URL') private readonly serverUrl: string,
    private http: HttpClient
  ) {}

  getAllWorkspaces(): Observable<WorkspaceFullDto[] | boolean> {
    return this.http.get<WorkspaceFullDto[]>(`${this.serverUrl}workspaces`)
      .pipe(
        catchError(() => of(false))
      );
  }

  getAllUnits(): Observable<UnitInViewDto[] | boolean> {
    return this.http.get<UnitInViewDto[]>(`${this.serverUrl}units`)
      .pipe(
        catchError(() => of(false))
      );
  }

  getAllUnitItems(): Observable<UnitItemInViewDto[] | boolean> {
    return this.http.get<UnitItemInViewDto[]>(`${this.serverUrl}unit-items`)
      .pipe(
        catchError(() => of(false))
      );
  }

  /**
   * Sets the metadata profiles of a group and nothing else of its settings: the API lays the settings
   * sent over the stored ones, so any further field would overwrite the group's states or default
   * modules (#1960).
   */
  setWorkspaceGroupProfiles(profiles: Profile[], workspaceGroupId: number): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}workspace-groups/${workspaceGroupId}`, {
        id: workspaceGroupId,
        settings: { profiles }
      })
      .pipe(succeeded());
  }

  getWorkspaceGroupById(workspaceGroupId: number):Observable<boolean | WorkspaceGroupFullDto> {
    return this.http
      .get<WorkspaceGroupFullDto>(`${this.serverUrl}workspace-groups/${workspaceGroupId}`)
      .pipe(
        catchError(() => of(false))
      );
  }

  getUsers(): Observable<UserInListDto[]> {
    return this.http
      .get<UserInListDto[]>(`${this.serverUrl}users`)
      .pipe(
        catchError(() => of([]))
      );
  }

  getUsersFull(): Observable<UserFullDto[]> {
    return this.getUsersFullRequest(false);
  }

  getUsersFullWithActivity(): Observable<UserFullDto[]> {
    return this.getUsersFullRequest(true);
  }

  private getUsersFullRequest(countAsActivity: boolean): Observable<UserFullDto[]> {
    let queryParams = new HttpParams();
    queryParams = queryParams.append('full', true);
    const headers = countAsActivity ? new HttpHeaders({ 'x-activity-intent': 'user' }) : undefined;
    const requestOptions = { params: queryParams, headers };
    return this.http
      .get<UserFullDto[]>(`${this.serverUrl}users`, requestOptions)
      .pipe(
        catchError(() => of([]))
      );
  }

  /**
   * The workspaces the user is assigned to (#942). `null` when they could not be loaded: an empty list
   * would show the account as one without a workspace.
   */
  getUserWorkspaces(userId: number): Observable<AssignedWorkspaceDto[] | null> {
    return this.http
      .get<AssignedWorkspaceDto[]>(`${this.serverUrl}users/${userId}/workspaces`)
      .pipe(
        catchError(() => of(null))
      );
  }

  addUser(newUser: CreateUserDto): Observable<boolean> {
    return this.http
      .post(`${this.serverUrl}users`, withTrimmedEmail(newUser))
      .pipe(succeeded());
  }

  changeUserData(id: number, newData: UserFullDto): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}users/${id}`, withTrimmedEmail(newData))
      .pipe(succeeded());
  }

  deleteUsers(users: number[]): Observable<boolean> {
    let queryParams = new HttpParams();
    users.forEach(id => { queryParams = queryParams.append('id', id); });
    return this.http
      .delete(`${this.serverUrl}users`, { params: queryParams })
      .pipe(succeeded());
  }

  deleteUserSession(userId: number, sessionId: string): Observable<boolean> {
    return this.http
      .delete(`${this.serverUrl}users/${userId}/sessions/${sessionId}`)
      .pipe(succeeded());
  }

  deleteUserOrphanedSessions(userId: number): Observable<boolean> {
    return this.http
      .delete(`${this.serverUrl}users/${userId}/orphaned-sessions`)
      .pipe(succeeded());
  }

  // A failure is answered with null, not with an empty list: saving a check onto that list would
  // replace the stored groups (#2070).
  getWorkspaceGroupsByAdmin(userId: number): Observable<WorkspaceGroupInListDto[] | null> {
    return this.http
      .get<WorkspaceGroupInListDto[]>(`${this.serverUrl}users/${userId}/administered-groups`)
      .pipe(
        catchError(() => of(null))
      );
  }

  setWorkspaceGroupsByAdmin(userId: number, accessTo: number[]): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}users/${userId}/administered-groups`, { ids: accessTo })
      .pipe(succeeded());
  }

  // A failure is answered with null, not with an empty list: saving a check onto that list would
  // replace the stored admins (#2070).
  getWorkspaceGroupAdmins(workspaceGroupId: number): Observable<UserInListDto[] | null> {
    return this.http
      .get<UserInListDto[]>(`${this.serverUrl}workspace-groups/${workspaceGroupId}/admins`)
      .pipe(
        catchError(() => of(null))
      );
  }

  setWorkspaceGroupAdmins(workspaceGroupId: number, accessTo: number[]): Observable<boolean> {
    return this.http
      .patch(
        `${this.serverUrl}workspace-groups/${workspaceGroupId}/admins`,
        accessTo
      )
      .pipe(succeeded());
  }

  deleteVeronaModules(files: string[]): Observable<boolean> {
    let queryParams = new HttpParams();
    files.forEach(file => { queryParams = queryParams.append('key', file); });
    return this.http
      .delete(`${this.serverUrl}verona-modules`, { params: queryParams })
      .pipe(succeeded());
  }

  /** Sets the address of a module's help, or removes it with `null` (#2526). */
  setModuleHelpUrl(moduleKey: string, helpUrl: string | null): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}verona-modules/${moduleKey}`, { helpUrl })
      .pipe(succeeded());
  }

  /**
   * Sets or removes the addresses of the help of several modules, one after the other: an upload may bring 90 (#2268).
   * Answers whether any was stored, so that the list is loaded again; each failure is shown on its own.
   */
  setModuleHelpUrls(changes: { key: string; helpUrl: string | null }[]): Observable<boolean> {
    return concat(...changes.map(change => this.setModuleHelpUrl(change.key, change.helpUrl))).pipe(
      toArray(),
      map(stored => stored.some(Boolean))
    );
  }

  getWorkspaceGroupList(): Observable<WorkspaceGroupInListDto[]> {
    return this.http
      .get<WorkspaceGroupInListDto[]>(`${this.serverUrl}workspace-groups`)
      .pipe(
        catchError(() => of([]))
      );
  }

  addWorkspaceGroup(workspaceGroupData: CreateWorkspaceGroupDto): Observable<boolean> {
    return this.http
      .post<boolean>(`${this.serverUrl}workspace-groups`, workspaceGroupData)
      .pipe(
        catchError(() => of(false))
      );
  }

  // A failure is answered with null, not with an empty list: an empty list says that nothing is deleted
  // along with the group (#2532).
  getWorkspacesOfGroup(workspaceGroupId: number): Observable<WorkspaceInListDto[] | null> {
    return this.http
      .get<WorkspaceInListDto[]>(`${this.serverUrl}workspace-groups/${workspaceGroupId}/workspaces`)
      .pipe(
        catchError(() => of(null))
      );
  }

  deleteWorkspaceGroups(ids: number[]): Observable<boolean> {
    let queryParams = new HttpParams();
    ids.forEach(id => { queryParams = queryParams.append('id', id); });
    return this.http
      .delete(`${this.serverUrl}workspace-groups`, {
        params: queryParams
      })
      .pipe(succeeded());
  }

  changeWorkspaceGroup(workspaceGroupData: WorkspaceGroupFullDto): Observable<boolean> {
    return this.http
      .patch<boolean>(
        `${this.serverUrl}workspace-groups/${workspaceGroupData.id}`,
        workspaceGroupData
      )
      .pipe(succeeded());
  }

  // Unlike getConfig of the app's BackendService, which falls back on the defaults for the start
  // page, this answers a failure with null: the form must not offer those defaults for saving (#1968).
  getAppConfig(): Observable<ConfigDto | null> {
    return this.http
      .get<ConfigDto>(`${this.serverUrl}settings/config`)
      .pipe(
        catchError(() => of(null))
      );
  }

  setAppConfig(appConfig: ConfigDto): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}settings/config`, appConfig)
      .pipe(succeeded());
  }

  setEffects(effects: EffectsDto): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}settings/effects`, effects)
      .pipe(succeeded());
  }

  setUnitValidation(unitValidation: UnitValidationDto): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}settings/unit-validation`, unitValidation)
      .pipe(succeeded());
  }

  setAppLogo(appLogo: AppLogoDto): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}settings/app-logo`, appLogo)
      .pipe(succeeded());
  }

  /** Sets the default package per package name, as a whole (#1358). */
  setResourcePackageDefaults(defaults: ResourcePackageChoice): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}resource-packages/defaults`, defaults)
      .pipe(succeeded());
  }

  /** Gives an installed package another package name, the name it stands in for (#1358). */
  setResourcePackageName(id: number, packageName: string): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}resource-packages/${id}`, { packageName })
      .pipe(succeeded());
  }

  /**
   * Every workspace group with the packages it chose (#1358): whom a new default or an overwritten
   * package reaches. Null when they could not be read.
   */
  getResourcePackageGroups(): Observable<ResourcePackageGroup[] | null> {
    return this.http
      .get<ResourcePackageGroup[]>(`${this.serverUrl}resource-packages/groups`)
      .pipe(catchError(() => of(null)));
  }

  deleteResourcePackages(ids: number[]): Observable<boolean> {
    let queryParams = new HttpParams();
    ids.forEach(id => { queryParams = queryParams.append('id', id); });
    return this.http
      .delete(`${this.serverUrl}resource-packages`, {
        params: queryParams
      })
      .pipe(succeeded());
  }

  // Without stored settings the API answers its defaults, so null means only that the load failed: the admin card
  // says so instead of showing empty fields (#2191). The same holds for getUnitExportConfig.
  getProfilesRegistry(): Observable<ProfilesRegistryDto | null> {
    return this.http
      .get<ProfilesRegistryDto>(`${this.serverUrl}settings/profiles-registry`)
      .pipe(
        catchError(() => of(null))
      );
  }

  setProfilesRegistry(profilesRegistryDto: ProfilesRegistryDto): Observable<boolean> {
    return this.http
      .patch(
        `${this.serverUrl}settings/profiles-registry`,
        profilesRegistryDto
      )
      .pipe(succeeded());
  }

  getUnitExportConfig(): Observable<UnitExportConfigDto | null> {
    return this.http
      .get<UnitExportConfigDto>(`${this.serverUrl}settings/unit-export-config`)
      .pipe(
        catchError(() => of(null))
      );
  }

  setUnitExportConfig(unitExportConfig: UnitExportConfigDto): Observable<boolean> {
    return this.http
      .patch(
        `${this.serverUrl}settings/unit-export-config`,
        unitExportConfig
      )
      .pipe(succeeded());
  }

  setMissingsProfiles(missingsProfiles: MissingsProfilesDto[]): Observable<boolean> {
    return this.http
      .patch(
        `${this.serverUrl}settings/missings-profiles`,
        missingsProfiles
      )
      .pipe(succeeded());
  }

  getMissingsProfiles():Observable<MissingsProfilesDto[]> {
    return this.http
      .get<MissingsProfilesDto[]>(`${this.serverUrl}settings/missings-profiles`)
      .pipe(
        // An empty list, not an empty array returned from catchError: that one emits nothing, and
        // the form never learns that the load is over (#1943).
        catchError(() => of([]))
      );
  }

  getUnitRichNoteTags(): Observable<UnitRichNoteTagDto[]> {
    return this.http
      .get<UnitRichNoteTagDto[]>(`${this.serverUrl}settings/unit-rich-note-tags`)
      .pipe(
        catchError(() => of([]))
      );
  }

  // A failure is answered with null, not with an empty config: the form would offer an empty field
  // for saving over the stored URLs (#1993).
  getUnitRichNoteTagsConfig(): Observable<UnitRichNoteTagDto[] | string[] | string | null> {
    return this.http
      .get<UnitRichNoteTagDto[] | string[] | string>(`${this.serverUrl}settings/unit-rich-note-tags-config`)
      .pipe(
        catchError(() => of(null))
      );
  }

  setUnitRichNoteTags(tags: UnitRichNoteTagDto[] | string[] | string): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}settings/unit-rich-note-tags-config`, tags)
      .pipe(succeeded());
  }

  downloadModule(moduleKey: string): Observable<Blob> {
    let queryParams = new HttpParams();
    queryParams = queryParams.append('download', true);
    return this.http.get(
      `${this.serverUrl}verona-modules/${moduleKey}`,
      {
        headers: {
          Accept: 'text/html'
        },
        params: queryParams,
        responseType: 'blob'
      }
    );
  }

  // A failure is answered with null: passed on as an error, it never reached the handler that takes
  // the spinner down (#2106).
  getWorkspaceReport(): Observable<WorkspaceReportDto[] | null> {
    return this.http.get<WorkspaceReportDto[]>(`${this.serverUrl}workspace-groups/report`).pipe(
      catchError(() => of(null))
    );
  }
}

import { Routes } from '@angular/router';
import { WorkspaceComponent } from './components/workspace/workspace.component';
import { canLeaveDialogs, canLeaveDialogsAndPage, canLeaveDialogsAndUnit } from './guards/leave-dialog.guard';
import { UnitEditorComponent } from './components/unit-editor/unit-editor.component';
import { UnitPreviewComponent } from './components/unit-preview/unit-preview.component';
import { UnitSchemerComponent } from './components/unit-schemer/unit-schemer.component';
import { UnitCommentsComponent } from './components/unit-comments/unit-comments.component';
import { UnitRichNotesComponent } from './components/unit-rich-notes/unit-rich-notes.component';
import { UnitPropertiesComponent } from './components/unit-properties/unit-properties.component';
import { UnitMetadataComponent } from './components/unit-metadata/unit-metadata.component';
import { WorkspaceOverviewComponent } from './components/workspace-overview/workspace-overview.component';
import { WorkspaceUserListComponent } from './components/workspace-user-list/workspace-user-list.component';
import { WorkspaceReportsComponent } from './components/workspace-reports/workspace-reports.component';
import { ShowMetadataComponent } from './components/show-metadata/show-metadata.component';
import { CodingReportComponent } from './components/coding-report/coding-report.component';
import { ExportCodingBookComponent } from './components/export-coding-book/export-coding-book.component';
import { GroupManageComponent } from './components/group-manage/group-manage.component';
import { WorkspaceSettingsComponent } from './components/workspace-settings/workspace-settings.component';
import { ReviewsComponent } from './components/reviews/reviews.component';
import { HiddenRouteGuard } from './guards/hidden-route.guard';
import { lastReportView } from './guards/last-report-view.guard';
import { UNIT_ROUTE_PATH } from './services/routing-helper.service';

/**
 * One workspace component holds the workspace's own tabs and the tabs of a unit alike, so that moving
 * between the overview and a unit keeps the list, the rights and the settings instead of building the
 * workspace anew. The unit's route has no component of its own: its tabs show in the workspace's outlets,
 * and leaving it -- for another unit or for the overview -- still asks about unsaved changes. The dialogs open over
 * the workspace are asked by the guard of the child route left, never by the parent's as well: the guards of all
 * routes left run at the same time, and both would ask at once (#2501).
 */
export const WORKSPACE_ROUTES: Routes = [
  {
    path: '',
    component: WorkspaceComponent,
    children: [
      {
        path: '', redirectTo: 'overview', pathMatch: 'full'
      },
      { path: 'overview', component: WorkspaceOverviewComponent, canDeactivate: [canLeaveDialogs] },
      { path: 'users', component: WorkspaceUserListComponent, canDeactivate: [canLeaveDialogs] },
      {
        path: 'reports',
        component: WorkspaceReportsComponent,
        canDeactivate: [canLeaveDialogs],
        children: [
          {
            path: '', redirectTo: 'metadata', pathMatch: 'full'
          },
          {
            path: 'metadata',
            component: ShowMetadataComponent,
            canActivate: [lastReportView],
            runGuardsAndResolvers: 'paramsOrQueryParamsChange'
          },
          { path: 'coding', component: CodingReportComponent },
          { path: 'codebook', component: ExportCodingBookComponent }
        ]
      },
      { path: 'reviews', component: ReviewsComponent, canDeactivate: [canLeaveDialogsAndPage] },
      { path: 'groups', component: GroupManageComponent, canDeactivate: [canLeaveDialogsAndPage] },
      { path: 'settings', component: WorkspaceSettingsComponent, canDeactivate: [canLeaveDialogsAndPage] },
      {
        path: UNIT_ROUTE_PATH,
        canDeactivate: [canLeaveDialogsAndUnit],
        children: [
          {
            path: '', redirectTo: 'properties', pathMatch: 'full'
          },
          { path: 'properties', component: UnitPropertiesComponent },
          { path: 'metadata', component: UnitMetadataComponent, canActivate: [HiddenRouteGuard] },
          { path: 'editor', component: UnitEditorComponent, canActivate: [HiddenRouteGuard] },
          { path: 'preview', component: UnitPreviewComponent, canActivate: [HiddenRouteGuard] },
          { path: 'schemer', component: UnitSchemerComponent, canActivate: [HiddenRouteGuard] },
          { path: 'comments', component: UnitCommentsComponent, canActivate: [HiddenRouteGuard] },
          { path: 'notes', component: UnitRichNotesComponent, canActivate: [HiddenRouteGuard] },
          { path: '**', component: UnitPropertiesComponent },
          {
            path: 'metadata', component: UnitMetadataComponent, outlet: 'secondary', canActivate: [HiddenRouteGuard]
          },
          {
            path: 'editor', component: UnitEditorComponent, outlet: 'secondary', canActivate: [HiddenRouteGuard]
          },
          {
            path: 'preview', component: UnitPreviewComponent, outlet: 'secondary', canActivate: [HiddenRouteGuard]
          },
          {
            path: 'schemer', component: UnitSchemerComponent, outlet: 'secondary', canActivate: [HiddenRouteGuard]
          },
          {
            path: 'comments', component: UnitCommentsComponent, outlet: 'secondary', canActivate: [HiddenRouteGuard]
          },
          {
            path: 'notes', component: UnitRichNotesComponent, outlet: 'secondary', canActivate: [HiddenRouteGuard]
          }
        ]
      }
    ]
  }
];

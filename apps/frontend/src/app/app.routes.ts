import { Routes } from '@angular/router';
import { AboutComponent } from './components/about/about.component';
import { HomeComponent } from './components/home/home.component';
import { authGuard } from './guards/auth.guard';
import { adminGuard, workspaceGroupAdminGuard } from './guards/role.guard';
import { reviewAuthGuard } from './guards/review-auth.guard';

export const APP_ROUTES: Routes = [
  { path: 'home', component: HomeComponent },
  { path: 'home/:login', component: HomeComponent },
  { path: 'about', component: AboutComponent },
  {
    path: 'print',
    loadChildren: () => import('./modules/print/print.routes').then(m => m.PRINT_ROUTES)
  },
  {
    path: 'admin',
    canActivate: [authGuard, adminGuard],
    loadChildren: () => import('./modules/admin/admin.routes').then(m => m.ADMIN_ROUTES)
  },
  {
    path: 'a/:ws',
    canActivate: [authGuard],
    loadChildren: () => import('./modules/workspace/workspace.routes').then(m => m.WORKSPACE_ROUTES)
  },
  {
    path: 'wsg-admin/:wsg',
    canActivate: [authGuard, workspaceGroupAdminGuard],
    loadChildren: () => import('./modules/wsg-admin/wsg-admin.routes').then(m => m.WSG_ADMIN_ROUTES)
  },
  {
    path: 'review/:review',
    // Not authGuard: password-protected review links authenticate as
    // anonymous review sessions with userId 0 (see reviewAuthGuard).
    canActivate: [reviewAuthGuard],
    loadChildren: () => import('./modules/review/review.routes').then(m => m.REVIEW_ROUTES)
  },
  {
    // the help in a tab of its own, before the login as well (#2588); before `:login`, which would take it for a name
    path: 'help',
    loadComponent: () => import('./components/help-page/help-page.component').then(m => m.HelpPageComponent)
  },
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: ':login', redirectTo: 'home/:login', pathMatch: 'full' }
];

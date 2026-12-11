
import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { adminGuard } from './core/admin.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./layouts/public-layout/public-layout').then(
        (m) => m.PublicLayout
      ),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/home/pages/home/home').then(
            (m) => m.Home
          ),
      },
      {
        path: 'search',
        loadComponent: () =>
          import('./features/search/pages/search/search').then(
            (m) => m.Search
          ),
      },
      {
        path: 'profile',
        canActivate: [authGuard],
        loadComponent: () => import('./features/profile/profile').then(m => m.Profile),
      },
      {
        path: 'admin',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/admin/pages/dashboard/dashboard').then(m => m.AdminDashboard),
      },
      {
        path: 'admin/categories',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/categories/categories').then(
            (m) => m.AdminCategories
          ),
      },
      {
        path: 'my-reports',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/reports/pages/my-reports/my-reports').then(
            (m) => m.MyReports
          ),
      },
      {
        path: 'claims',
        canActivate: [authGuard],
        loadComponent: () => import('./features/claims/claims').then(m => m.Claims),
      },
      {
        path: 'messages',
        canActivate: [authGuard],
        loadComponent: () =>
          import(
            './features/messages/pages/conversation-list/conversation-list'
          ).then((m) => m.ConversationList),
      },
      {
        path: 'messages/:id',
        canActivate: [authGuard],
        loadComponent: () =>
          import(
            './features/messages/pages/conversation-detail/conversation-detail'
          ).then((m) => m.ConversationDetail),
      },
      {
        path: 'reports/create',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/reports/pages/report-create/report-create').then(
            (m) => m.ReportCreate
          ),
      },
      {
        path: 'reports/:id/edit',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/reports/pages/report-create/report-create').then(
            (m) => m.ReportCreate
          ),
      },
      {
        path: 'reports/:id',
        loadComponent: () =>
          import('./features/reports/pages/report-detail/report-detail').then(
            (m) => m.ReportDetail
          ),
      },
      {
        path: 'login',
        loadComponent: () =>
          import('./features/auth/pages/login/login').then((m) => m.Login),
      },
      {
        path: 'register',
        loadComponent: () =>
          import('./features/auth/pages/register/register').then(
            (m) => m.Register
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];

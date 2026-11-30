
import { Routes } from '@angular/router';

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
        path: 'reports/create',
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
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];

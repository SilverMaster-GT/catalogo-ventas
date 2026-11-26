import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/home-page/home-page').then((module) => module.HomePage),
  },
  {
    path: ':catalogSlug/:productSlug',
    loadComponent: () =>
      import('./pages/product-page/product-page').then((module) => module.ProductPage),
  },
  {
    path: ':catalogSlug',
    loadComponent: () =>
      import('./pages/catalog-page/catalog-page').then((module) => module.CatalogPage),
  },
  {
    path: '**',
    redirectTo: '',
  },
];

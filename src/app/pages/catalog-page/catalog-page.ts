import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, inject, NgZone, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { catchError, distinctUntilChanged, from, map, of, switchMap } from 'rxjs';
import { CatalogDataService } from '../../data/catalog-data.service';
import { isFirebaseConfigured } from '../../environments/environment';
import { Catalog, Product } from '../../models/catalog';
import { ThemeBackground } from '../../shared/theme-background.component';

interface CatalogPageState {
  catalog: Catalog | null;
  products: Product[];
  error: string | null;
}

@Component({
  selector: 'app-catalog-page',
  imports: [CommonModule, RouterLink, MatButtonModule, MatChipsModule, ThemeBackground],
  templateUrl: './catalog-page.html',
  styleUrl: './catalog-page.css',
})
export class CatalogPage {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(CatalogDataService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly zone = inject(NgZone);

  protected readonly catalog = signal<Catalog | null>(null);
  protected readonly products = signal<Product[]>([]);
  protected readonly failedProductImageIds = signal<ReadonlySet<string>>(new Set());
  protected readonly loadedProductImageIds = signal<ReadonlySet<string>>(new Set());
  protected readonly availableProductCount = computed(
    () => this.products().filter((product) => product.available).length,
  );
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly catalogSlug = signal('');

  constructor() {
    this.route.paramMap
      .pipe(
        map((params) => params.get('catalogSlug') ?? ''),
        distinctUntilChanged(),
        switchMap((slug) => {
          this.catalogSlug.set(slug);
          this.failedProductImageIds.set(new Set());
          this.loadedProductImageIds.set(new Set());
          this.loading.set(true);
          this.error.set(null);

          if (!isFirebaseConfigured) {
            return of({
              catalog: null,
              products: [],
              error: 'Firebase no está configurado. Completa src/app/environments/environment.ts.',
            } satisfies CatalogPageState);
          }

          return from(
            this.data.getCatalog(slug).then(async (catalog) => ({
              catalog,
              products: catalog ? await this.data.getProducts(slug) : [],
              error: null,
            })),
          ).pipe(
            catchError((cause: unknown) => {
              console.error('Error al cargar el catálogo:', cause);
              return of({
                catalog: null,
                products: [],
                error:
                  'No se pudo cargar el catálogo. Verifica tu conexión y las reglas de Firestore.',
              } satisfies CatalogPageState);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((state) =>
        this.zone.run(() => {
          this.catalog.set(state.catalog);
          this.products.set(state.products);
          this.error.set(state.error);
          this.loading.set(false);
        }),
      );
  }

  protected onProductImageError(productId: string): void {
    this.failedProductImageIds.update((failedIds) => new Set(failedIds).add(productId));
  }

  protected onProductImageLoad(productId: string): void {
    this.loadedProductImageIds.update((loadedIds) => new Set(loadedIds).add(productId));
  }
}

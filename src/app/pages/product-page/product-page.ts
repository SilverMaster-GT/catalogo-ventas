import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { catchError, distinctUntilChanged, from, map, of, switchMap } from 'rxjs';
import { CatalogDataService } from '../../data/catalog-data.service';
import { isFirebaseConfigured } from '../../environments/environment';
import { Catalog, Product } from '../../models/catalog';

interface ProductPageState {
  catalog: Catalog | null;
  product: Product | null;
  error: string | null;
}

@Component({
  selector: 'app-product-page',
  imports: [CommonModule, RouterLink, MatButtonModule, MatChipsModule],
  templateUrl: './product-page.html',
  styleUrl: './product-page.css',
})
export class ProductPage {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(CatalogDataService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly catalog = signal<Catalog | null>(null);
  protected readonly product = signal<Product | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly catalogSlug = signal('');

  constructor() {
    this.route.paramMap
      .pipe(
        map((params) => ({
          catalogSlug: params.get('catalogSlug') ?? '',
          productSlug: params.get('productSlug') ?? '',
        })),
        distinctUntilChanged(
          (previous, current) =>
            previous.catalogSlug === current.catalogSlug &&
            previous.productSlug === current.productSlug,
        ),
        switchMap(({ catalogSlug, productSlug }) => {
          this.catalogSlug.set(catalogSlug);
          this.loading.set(true);
          this.error.set(null);

          if (!isFirebaseConfigured) {
            return of({
              catalog: null,
              product: null,
              error: 'Firebase no está configurado. Completa src/app/environments/environment.ts.',
            } satisfies ProductPageState);
          }

          return from(
            this.data.getCatalog(catalogSlug).then(async (catalog) => ({
              catalog,
              product: catalog ? await this.data.getProduct(catalogSlug, productSlug) : null,
              error: null,
            })),
          ).pipe(
            catchError((cause: unknown) => {
              console.error('Error al cargar el producto:', cause);
              return of({
                catalog: null,
                product: null,
                error:
                  'No se pudo cargar el producto. Verifica tu conexión y las reglas de Firestore.',
              } satisfies ProductPageState);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((state) => {
        this.catalog.set(state.catalog);
        this.product.set(state.product);
        this.error.set(state.error);
        this.loading.set(false);
      });
  }
}

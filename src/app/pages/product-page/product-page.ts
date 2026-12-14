import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, NgZone, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { catchError, distinctUntilChanged, from, map, of, switchMap } from 'rxjs';
import { CatalogDataService } from '../../data/catalog-data.service';
import { OrderDataService, SubmitOrderInput } from '../../data/order-data.service';
import { isFirebaseConfigured } from '../../environments/environment';
import { Catalog, Product } from '../../models/catalog';
import { ThemeBackground } from '../../shared/theme-background.component';

function normalizeGuatemalaPhone(value: string): string | null {
  const normalized = value.replace(/[\s()-]/g, '');
  const digits = normalized.startsWith('+') ? normalized.slice(1) : normalized;
  const nationalNumber =
    digits.length === 11 && digits.startsWith('502') ? digits.slice(3) : digits;

  return /^[2-7]\d{7}$/.test(nationalNumber) ? `+502${nationalNumber}` : null;
}

const phoneNumberValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = typeof control.value === 'string' ? control.value : '';
  return normalizeGuatemalaPhone(value) ? null : { phoneNumber: true };
};

function normalizedTextLengthValidator(minimum: number, maximum: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = typeof control.value === 'string' ? control.value : '';
    const normalized = value.trim().replace(/\s+/g, ' ');
    if (normalized.length < minimum) {
      return { minlength: { requiredLength: minimum, actualLength: normalized.length } };
    }
    if (normalized.length > maximum) {
      return { maxlength: { requiredLength: maximum, actualLength: normalized.length } };
    }
    return null;
  };
}

function getOrderErrorMessage(cause: unknown): string {
  if (typeof cause !== 'object' || cause === null || !('code' in cause)) {
    return 'No se pudo registrar el pedido. Inténtalo de nuevo.';
  }

  switch (cause.code) {
    case 'failed-precondition':
      return 'El inventario cambió o el producto se agotó. Actualiza la página para ver su estado.';
    case 'not-found':
      return 'El catálogo o el producto ya no está disponible.';
    case 'invalid-argument':
      return 'Revisa los datos ingresados e inténtalo de nuevo.';
    case 'permission-denied':
      return 'Firestore no autorizó el pedido. Actualiza la página y verifica los datos.';
    case 'unavailable':
    case 'deadline-exceeded':
      return 'No se pudo conectar con Firestore. Inténtalo de nuevo.';
    default:
      return 'No se pudo registrar el pedido. Inténtalo de nuevo.';
  }
}

interface ProductPageState {
  catalog: Catalog | null;
  product: Product | null;
  error: string | null;
}

@Component({
  selector: 'app-product-page',
  imports: [
    CommonModule,
    RouterLink,
    MatButtonModule,
    MatChipsModule,
    ReactiveFormsModule,
    ThemeBackground,
  ],
  templateUrl: './product-page.html',
  styleUrl: './product-page.css',
})
export class ProductPage {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(CatalogDataService);
  private readonly orders = inject(OrderDataService);
  private readonly formBuilder = inject(FormBuilder).nonNullable;
  private readonly destroyRef = inject(DestroyRef);
  private readonly zone = inject(NgZone);

  protected readonly catalog = signal<Catalog | null>(null);
  protected readonly product = signal<Product | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly catalogSlug = signal('');
  protected readonly submittingOrder = signal(false);
  protected readonly orderError = signal<string | null>(null);
  protected readonly registeredOrder = signal<{ orderId: string } | null>(null);
  private orderRequestId: string | null = null;
  private routeVersion = 0;

  protected readonly orderForm = this.formBuilder.group({
    recipientName: ['', [Validators.required, normalizedTextLengthValidator(2, 120)]],
    phoneOne: ['', [Validators.required, phoneNumberValidator, Validators.maxLength(24)]],
    phoneTwo: ['', [Validators.required, phoneNumberValidator, Validators.maxLength(24)]],
    deliveryAddress: ['', [Validators.required, normalizedTextLengthValidator(8, 500)]],
  });

  constructor() {
    this.orderForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (!this.submittingOrder()) {
        this.orderRequestId = null;
      }
    });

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
          this.routeVersion += 1;
          this.submittingOrder.set(false);
          this.orderForm.enable({ emitEvent: false });
          this.orderForm.reset(
            {
              recipientName: '',
              phoneOne: '',
              phoneTwo: '',
              deliveryAddress: '',
            },
            { emitEvent: false },
          );
          this.catalogSlug.set(catalogSlug);
          this.loading.set(true);
          this.error.set(null);
          this.registeredOrder.set(null);
          this.orderError.set(null);
          this.orderRequestId = null;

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
      .subscribe((state) =>
        this.zone.run(() => {
          this.catalog.set(state.catalog);
          this.product.set(state.product);
          this.error.set(state.error);
          this.loading.set(false);
        }),
      );
  }

  protected async submitOrder(): Promise<void> {
    if (this.orderForm.invalid || this.submittingOrder()) {
      this.orderForm.markAllAsTouched();
      return;
    }

    const catalog = this.catalog();
    const product = this.product();
    if (!catalog || !product?.available) {
      this.orderError.set('Este producto ya no está disponible para pedidos.');
      return;
    }

    const form = this.orderForm.getRawValue();
    const phoneOne = normalizeGuatemalaPhone(form.phoneOne);
    const phoneTwo = normalizeGuatemalaPhone(form.phoneTwo);
    if (!phoneOne || !phoneTwo) {
      this.orderForm.markAllAsTouched();
      return;
    }

    this.submittingOrder.set(true);
    this.orderError.set(null);
    this.orderForm.disable({ emitEvent: false });

    const requestRouteVersion = this.routeVersion;
    const requestId = this.orderRequestId ?? crypto.randomUUID();
    this.orderRequestId = requestId;
    const input: SubmitOrderInput = {
      requestId,
      catalogId: catalog.id,
      productId: product.id,
      recipientName: form.recipientName.trim(),
      phones: [phoneOne, phoneTwo],
      deliveryAddress: form.deliveryAddress.trim(),
    };

    try {
      const { orderId } = await this.orders.submit(input);
      if (requestRouteVersion !== this.routeVersion) {
        return;
      }

      this.registeredOrder.set({ orderId });
      this.orderRequestId = null;
      const remainingQuantity =
        product.saleType === 'unique' ? 0 : Math.max(0, (product.stockQuantity ?? 1) - 1);
      this.product.set({
        ...product,
        stockQuantity: remainingQuantity,
        available: remainingQuantity > 0,
        inventoryStatus:
          remainingQuantity > 0
            ? 'available'
            : product.saleType === 'unique'
              ? 'sold'
              : 'out_of_stock',
      });
    } catch (cause) {
      console.error('Error al registrar el pedido:', cause);
      if (requestRouteVersion === this.routeVersion) {
        this.orderError.set(getOrderErrorMessage(cause));
      }
    } finally {
      if (requestRouteVersion === this.routeVersion) {
        this.submittingOrder.set(false);
        if (!this.registeredOrder()) {
          this.orderForm.enable({ emitEvent: false });
        }
      }
    }
  }
}

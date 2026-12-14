import { inject, Injectable } from '@angular/core';
import { Firestore, collection, getDoc, getDocs, doc } from '@angular/fire/firestore';
import { Catalog, Product, normalizeCatalogTemplate } from '../models/catalog';

@Injectable({ providedIn: 'root' })
export class CatalogDataService {
  private readonly firestore = inject(Firestore, { optional: true });

  async getCatalog(slug: string): Promise<Catalog | null> {
    const snapshot = await getDoc(doc(this.requireFirestore(), 'catalogs', slug));
    if (!snapshot.exists()) {
      return null;
    }

    const data = snapshot.data();
    if (data['published'] !== true) {
      return null;
    }

    return {
      id: snapshot.id,
      name: this.stringValue(data['name'], snapshot.id),
      slogan: this.stringValue(data['slogan']),
      template: normalizeCatalogTemplate(data['template']),
      description: this.stringValue(data['description']),
      coverImageUrl: this.stringValue(data['coverImageUrl']),
    };
  }

  async getProducts(catalogSlug: string): Promise<Product[]> {
    const products = collection(this.requireFirestore(), 'catalogs', catalogSlug, 'products');
    const snapshot = await getDocs(products);

    return snapshot.docs.map((product) => this.toProduct(product.id, product.data()));
  }

  async getProduct(catalogSlug: string, productSlug: string): Promise<Product | null> {
    const snapshot = await getDoc(
      doc(this.requireFirestore(), 'catalogs', catalogSlug, 'products', productSlug),
    );
    return snapshot.exists() ? this.toProduct(snapshot.id, snapshot.data()) : null;
  }

  private requireFirestore(): Firestore {
    if (!this.firestore) {
      throw new Error(
        'Firebase no está configurado. Completa src/app/environments/environment.ts.',
      );
    }

    return this.firestore;
  }

  private stringValue(value: unknown, fallback = ''): string {
    if (typeof value !== 'string') {
      return fallback;
    }

    return value.trim() || fallback;
  }

  private numberValue(value: unknown): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  }

  private toProduct(id: string, data: Record<string, unknown>): Product {
    const saleType = data['saleType'] === 'unique' ? 'unique' : 'stock';
    const stockQuantity = this.optionalStockQuantity(data['stockQuantity']);
    const available = data['available'] === true && stockQuantity !== null && stockQuantity > 0;

    return {
      id,
      name: this.stringValue(data['name'], id),
      description: this.stringValue(data['description']),
      imageUrl: this.stringValue(data['imageUrl']),
      price: this.numberValue(data['price']),
      currency: 'GTQ',
      saleType,
      stockQuantity,
      available,
      inventoryStatus:
        !available && stockQuantity !== null && stockQuantity <= 0
          ? saleType === 'unique'
            ? 'sold'
            : 'out_of_stock'
          : available
            ? 'available'
            : 'unavailable',
    };
  }

  private optionalStockQuantity(value: unknown): number | null {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
  }
}

import { inject, Injectable } from '@angular/core';
import { Firestore, collection, getDoc, getDocs, doc, query, where } from '@angular/fire/firestore';
import { Catalog, Product } from '../models/catalog';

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
      description: this.stringValue(data['description']),
      coverImageUrl: this.stringValue(data['coverImageUrl']),
    };
  }

  async getAvailableProducts(catalogSlug: string): Promise<Product[]> {
    const products = collection(this.requireFirestore(), 'catalogs', catalogSlug, 'products');
    const snapshot = await getDocs(query(products, where('available', '==', true)));

    return snapshot.docs.map((product) => {
      const data = product.data();
      return {
        id: product.id,
        name: this.stringValue(data['name'], product.id),
        description: this.stringValue(data['description']),
        imageUrl: this.stringValue(data['imageUrl']),
        price: this.numberValue(data['price']),
        currency: this.stringValue(data['currency'], 'MXN'),
      };
    });
  }

  async getProduct(catalogSlug: string, productSlug: string): Promise<Product | null> {
    const products = await this.getAvailableProducts(catalogSlug);
    return products.find((product) => product.id === productSlug) ?? null;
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
    return typeof value === 'string' ? value : fallback;
  }

  private numberValue(value: unknown): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  }
}

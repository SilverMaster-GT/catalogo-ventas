import { inject, Injectable } from '@angular/core';
import { Firestore, doc, runTransaction } from '@angular/fire/firestore';
import demoCatalog from '../../../examples/catalogo-demo.json';

@Injectable({ providedIn: 'root' })
export class DemoCatalogSeeder {
  private readonly firestore = inject(Firestore, { optional: true });

  async seedIfMissing(): Promise<void> {
    const firestore = this.firestore;
    if (!firestore || typeof window === 'undefined') {
      return;
    }

    const catalogRef = doc(firestore, demoCatalog.catalog.path);
    const productRefs = demoCatalog.products.map(({ path }) => doc(firestore, path));

    await runTransaction(firestore, async (transaction) => {
      const catalogSnapshot = await transaction.get(catalogRef);
      if (catalogSnapshot.exists()) {
        return;
      }

      const productSnapshots = await Promise.all(
        productRefs.map((productRef) => transaction.get(productRef)),
      );

      transaction.set(catalogRef, demoCatalog.catalog.data);
      productSnapshots.forEach((productSnapshot, index) => {
        if (!productSnapshot.exists()) {
          transaction.set(productRefs[index], demoCatalog.products[index].data);
        }
      });
    });
  }
}

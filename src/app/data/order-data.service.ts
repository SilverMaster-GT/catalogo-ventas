import { inject, Injectable } from '@angular/core';
import { Firestore, doc, getDoc, runTransaction, serverTimestamp } from '@angular/fire/firestore';

export interface SubmitOrderInput {
  requestId: string;
  catalogId: string;
  productId: string;
  recipientName: string;
  phones: string[];
  deliveryAddress: string;
}

class OrderSubmissionError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'OrderSubmissionError';
  }
}

@Injectable({ providedIn: 'root' })
export class OrderDataService {
  private readonly firestore = inject(Firestore, { optional: true });

  async submit(input: SubmitOrderInput): Promise<{ orderId: string }> {
    if (!this.firestore) {
      throw new Error('Firebase no está configurado.');
    }

    const catalogRef = doc(this.firestore, 'catalogs', input.catalogId);
    const productRef = doc(
      this.firestore,
      'catalogs',
      input.catalogId,
      'products',
      input.productId,
    );
    const orderRef = doc(this.firestore, 'orders', input.requestId);
    const receiptRef = doc(this.firestore, 'orderReceipts', input.requestId);

    const existingReceipt = await getDoc(receiptRef);
    if (existingReceipt.exists() && existingReceipt.data()['orderId'] === input.requestId) {
      return { orderId: input.requestId };
    }

    await runTransaction(this.firestore, async (transaction) => {
      const [catalogSnapshot, productSnapshot] = await Promise.all([
        transaction.get(catalogRef),
        transaction.get(productRef),
      ]);

      if (!catalogSnapshot.exists() || catalogSnapshot.data()['published'] !== true) {
        throw new OrderSubmissionError('not-found', 'El catálogo ya no está disponible.');
      }
      if (!productSnapshot.exists()) {
        throw new OrderSubmissionError('not-found', 'El producto ya no está disponible.');
      }

      const product = productSnapshot.data();
      if (product['available'] !== true) {
        throw new OrderSubmissionError('failed-precondition', 'El producto está agotado.');
      }

      const stockQuantity = product['stockQuantity'];
      if (
        typeof stockQuantity !== 'number' ||
        !Number.isSafeInteger(stockQuantity) ||
        stockQuantity <= 0
      ) {
        throw new OrderSubmissionError(
          'failed-precondition',
          'El inventario no está configurado o el producto está agotado.',
        );
      }

      const saleType = product['saleType'] === 'unique' ? 'unique' : 'stock';
      const remainingQuantity = saleType === 'unique' ? 0 : stockQuantity - 1;
      const productName = typeof product['name'] === 'string' ? product['name'] : input.productId;
      const price =
        typeof product['price'] === 'number' && Number.isFinite(product['price'])
          ? product['price']
          : 0;

      transaction.update(productRef, {
        stockQuantity: remainingQuantity,
        available: remainingQuantity > 0,
        lastOrderId: input.requestId,
      });
      transaction.set(orderRef, {
        catalogId: input.catalogId,
        productId: input.productId,
        product: {
          name: productName,
          price,
          currency: 'GTQ',
          saleType,
        },
        customer: {
          recipientName: input.recipientName,
          phones: input.phones,
          deliveryAddress: input.deliveryAddress,
        },
        status: 'pending_crm_follow_up',
        createdAt: serverTimestamp(),
      });
      transaction.set(receiptRef, { orderId: input.requestId });
    });

    return { orderId: input.requestId };
  }
}

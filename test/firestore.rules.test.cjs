const assert = require('node:assert/strict');
const { after, before, beforeEach, test } = require('node:test');
const { readFileSync } = require('node:fs');
const {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} = require('@firebase/rules-unit-testing');
const {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  query,
} = require('firebase/firestore');
const demoCatalog = require('../examples/catalogo-demo.json');

const projectId = 'demo-catalogo-rules';
const catalogId = 'catalogo-prueba';
const productId = 'producto-prueba';
let testEnvironment;

before(async () => {
  testEnvironment = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: readFileSync(process.env.FIRESTORE_RULES_PATH || 'firestore.rules', 'utf8'),
    },
  });
});

after(async () => {
  await testEnvironment.cleanup();
});

beforeEach(async () => {
  await testEnvironment.clearFirestore();
});

async function seedProduct(saleType = 'stock', stockQuantity = 2, isGeneral = false) {
  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'catalogs', catalogId), {
      name: 'Catálogo de prueba',
      published: true,
      ownerUid: 'seller-owner',
      coOwnerUids: ['seller-co-owner'],
      isGeneral,
    });
    await setDoc(doc(firestore, 'catalogs', catalogId, 'products', productId), {
      name: 'Producto de prueba',
      price: 100,
      currency: 'GTQ',
      saleType,
      stockQuantity,
      available: true,
    });
  });
}

async function seedPendingOrder(orderId, saleType = 'stock') {
  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    const firestore = context.firestore();
    const remaining = saleType === 'unique' ? 0 : 1;
    await updateDoc(doc(firestore, 'catalogs', catalogId, 'products', productId), {
      saleType,
      stockQuantity: remaining,
      available: remaining > 0,
      lastOrderId: orderId,
    });
    await setDoc(doc(firestore, 'orders', orderId), orderData({
      createdAt: new Date('2025-01-01T00:00:00Z'),
    }, saleType));
  });
}

function orderData(changes = {}, saleType = 'stock') {
  const { product = {}, customer = {}, ...orderChanges } = changes;

  return {
    catalogId,
    productId,
    product: {
      name: 'Producto de prueba',
      price: 100,
      currency: 'GTQ',
      saleType,
      ...product,
    },
    customer: {
      recipientName: 'Cliente de prueba',
      phones: ['+50255551234', '+50244441234'],
      deliveryAddress: 'Zona 1, Ciudad de Guatemala',
      ...customer,
    },
    status: 'pending_crm_follow_up',
    createdAt: serverTimestamp(),
    ...orderChanges,
  };
}

async function placeOrder(db, orderId, changes = {}, saleType = 'stock') {
  const catalogRef = doc(db, 'catalogs', catalogId);
  const productRef = doc(db, 'catalogs', catalogId, 'products', productId);
  const orderRef = doc(db, 'orders', orderId);
  const receiptRef = doc(db, 'orderReceipts', orderId);

  await runTransaction(db, async (transaction) => {
    const [catalogSnapshot, productSnapshot] = await Promise.all([
      transaction.get(catalogRef),
      transaction.get(productRef),
    ]);
    assert.ok(catalogSnapshot.exists());
    assert.ok(productSnapshot.exists());

    const quantity = productSnapshot.data().stockQuantity;
    const remaining = saleType === 'unique' ? 0 : quantity - 1;
    transaction.update(productRef, {
      stockQuantity: remaining,
      available: remaining > 0,
      lastOrderId: orderId,
    });
    transaction.set(orderRef, orderData(changes, saleType));
    transaction.set(receiptRef, { orderId });
  });
}

test('allows an atomic stock reservation and keeps orders private', async () => {
  await seedProduct();
  const db = testEnvironment.unauthenticatedContext().firestore();
  const orderId = 'd74b9d1c-9a58-48ac-9fe5-7bced85e79e2';

  await assertSucceeds(placeOrder(db, orderId));
  await assertFails(getDoc(doc(db, 'orders', orderId)));
  await assertFails(getDocs(collection(db, 'orders')));
  await assertSucceeds(getDoc(doc(db, 'orderReceipts', orderId)));
  await assertFails(getDocs(collection(db, 'orderReceipts')));

  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    const firestore = context.firestore();
    const product = await getDoc(doc(firestore, 'catalogs', catalogId, 'products', productId));
    const order = await getDoc(doc(firestore, 'orders', orderId));
    const receipt = await getDoc(doc(firestore, 'orderReceipts', orderId));
    assert.equal(product.data().stockQuantity, 1);
    assert.equal(order.data().status, 'pending_crm_follow_up');
    assert.deepEqual(receipt.data(), { orderId });
  });
});

test('reserves the entire remaining quantity for unique products', async () => {
  await seedProduct('unique', 1);
  const db = testEnvironment.unauthenticatedContext().firestore();

  await assertSucceeds(placeOrder(db, 'd74b9d1c-9a58-48ac-9fe5-7bced85e79e3', {}, 'unique'));
});

test('rejects mismatched prices and product updates without a corresponding order', async () => {
  await seedProduct();
  const db = testEnvironment.unauthenticatedContext().firestore();
  const productRef = doc(db, 'catalogs', catalogId, 'products', productId);
  const receiptId = 'd74b9d1c-9a58-48ac-9fe5-7bced85e79e6';

  await assertFails(setDoc(doc(db, 'orderReceipts', receiptId), { orderId: receiptId }));
  await assertFails(
    placeOrder(db, 'd74b9d1c-9a58-48ac-9fe5-7bced85e79e4', {
      product: { price: 1 },
    }),
  );
  await assertFails(
    runTransaction(db, async (transaction) => {
      const product = await transaction.get(productRef);
      transaction.update(productRef, {
        stockQuantity: product.data().stockQuantity - 1,
        available: true,
        lastOrderId: 'd74b9d1c-9a58-48ac-9fe5-7bced85e79e5',
      });
    }),
  );
});

test('allows only catalog owners and co-owners to read private orders', async () => {
  await seedProduct('stock', 2, true);
  const orderId = 'd74b9d1c-9a58-48ac-9fe5-7bced85e79e7';
  await seedPendingOrder(orderId);

  const ownerDb = testEnvironment.authenticatedContext('seller-owner', {
    email_verified: true,
  }).firestore();
  const coOwnerDb = testEnvironment.authenticatedContext('seller-co-owner', {
    email_verified: true,
  }).firestore();
  const generalEditorDb = testEnvironment.authenticatedContext('general-editor', {
    email_verified: true,
  }).firestore();
  const ordersQuery = (db) =>
    getDocs(query(collection(db, 'orders'), where('catalogId', '==', catalogId)));

  await assertSucceeds(getDoc(doc(ownerDb, 'orders', orderId)));
  await assertSucceeds(ordersQuery(ownerDb));
  await assertSucceeds(ordersQuery(coOwnerDb));
  await assertFails(getDoc(doc(generalEditorDb, 'orders', orderId)));
  await assertFails(ordersQuery(generalEditorDb));
});

test('allows owner order tracking and atomically restores stock once', async () => {
  await seedProduct();
  const orderId = 'd74b9d1c-9a58-48ac-9fe5-7bced85e79e8';
  await seedPendingOrder(orderId);
  const db = testEnvironment.authenticatedContext('seller-owner', {
    email_verified: true,
  }).firestore();
  const orderRef = doc(db, 'orders', orderId);
  const productRef = doc(db, 'catalogs', catalogId, 'products', productId);

  await assertSucceeds(
    updateDoc(orderRef, {
      contacted: true,
      contactedAt: serverTimestamp(),
      shippingStatus: 'preparing',
      trackingNumber: 'GUIA-123',
      notes: 'Confirmar horario de entrega',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    runTransaction(db, async (transaction) => {
      const [order, product] = await Promise.all([
        transaction.get(orderRef),
        transaction.get(productRef),
      ]);
      const quantity = product.data().stockQuantity + 1;
      transaction.update(productRef, {
        stockQuantity: quantity,
        available: true,
        lastOrderId: orderId,
      });
      transaction.update(orderRef, {
        status: 'cancelled',
        stockRestored: true,
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      assert.equal(order.data().status, 'pending_crm_follow_up');
    }),
  );

  await assertFails(
    runTransaction(db, async (transaction) => {
      const [order, product] = await Promise.all([
        transaction.get(orderRef),
        transaction.get(productRef),
      ]);
      transaction.update(productRef, {
        stockQuantity: product.data().stockQuantity + 1,
        available: true,
        lastOrderId: orderId,
      });
      transaction.update(orderRef, {
        status: 'cancelled',
        stockRestored: true,
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }),
  );

  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    const firestore = context.firestore();
    assert.equal(
      (await getDoc(doc(firestore, 'catalogs', catalogId, 'products', productId))).data()
        .stockQuantity,
      2,
    );
    assert.equal((await getDoc(doc(firestore, 'orders', orderId))).data().stockRestored, true);
  });
});

test('restores a unique product only when its reservation is still current', async () => {
  await seedProduct('unique', 1);
  const orderId = 'd74b9d1c-9a58-48ac-9fe5-7bced85e79e9';
  await seedPendingOrder(orderId, 'unique');
  const db = testEnvironment.authenticatedContext('seller-owner', {
    email_verified: true,
  }).firestore();
  const orderRef = doc(db, 'orders', orderId);
  const productRef = doc(db, 'catalogs', catalogId, 'products', productId);

  await assertSucceeds(
    runTransaction(db, async (transaction) => {
      await Promise.all([transaction.get(orderRef), transaction.get(productRef)]);
      transaction.update(productRef, {
        stockQuantity: 1,
        available: true,
        lastOrderId: orderId,
      });
      transaction.update(orderRef, {
        status: 'cancelled',
        stockRestored: true,
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }),
  );
});

test('allows owners to confirm pending orders and prevents later stock returns', async () => {
  await seedProduct();
  const orderId = 'd74b9d1c-9a58-48ac-9fe5-7bced85e79ea';
  await seedPendingOrder(orderId);
  const db = testEnvironment.authenticatedContext('seller-owner', {
    email_verified: true,
  }).firestore();
  const orderRef = doc(db, 'orders', orderId);
  const productRef = doc(db, 'catalogs', catalogId, 'products', productId);

  await assertSucceeds(
    updateDoc(orderRef, {
      status: 'confirmed',
      confirmedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    runTransaction(db, async (transaction) => {
      const [order, product] = await Promise.all([
        transaction.get(orderRef),
        transaction.get(productRef),
      ]);
      transaction.update(productRef, {
        stockQuantity: product.data().stockQuantity + 1,
        available: true,
        lastOrderId: orderId,
      });
      transaction.update(orderRef, {
        status: 'cancelled',
        stockRestored: true,
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      assert.equal(order.data().status, 'confirmed');
    }),
  );
});

test('permits only the fixed demo documents to be seeded from the browser', async () => {
  const db = testEnvironment.unauthenticatedContext().firestore();
  const catalogRef = doc(db, demoCatalog.catalog.path);
  const productRefs = demoCatalog.products.map(({ path }) => doc(db, path));

  await assertSucceeds(
    runTransaction(db, async (transaction) => {
      const catalog = await transaction.get(catalogRef);
      assert.equal(catalog.exists(), false);
      const products = await Promise.all(
        productRefs.map((productRef) => transaction.get(productRef)),
      );
      assert.ok(products.every((product) => !product.exists()));

      transaction.set(catalogRef, demoCatalog.catalog.data);
      products.forEach((product, index) => {
        if (!product.exists()) {
          transaction.set(productRefs[index], demoCatalog.products[index].data);
        }
      });
    }),
  );
  await assertFails(
    setDoc(doc(db, 'catalogs', 'catalogo-arbitrario'), {
      name: 'No permitido',
      published: true,
    }),
  );
  await assertFails(
    setDoc(doc(db, 'catalogs', 'cafe-de-barrio', 'products', 'producto-arbitrario'), {
      name: 'No permitido',
      price: 1,
      currency: 'GTQ',
      available: true,
      saleType: 'stock',
      stockQuantity: 1,
    }),
  );
});

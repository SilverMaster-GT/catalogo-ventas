# Cataloga

Aplicación de catálogos públicos construida con Angular Material y Firebase Firestore. Angular Material se distribuye bajo licencia MIT. Cada catálogo y cada producto tienen su propia dirección:

La app está configurada para Guatemala: los precios se muestran en quetzales (GTQ), y los teléfonos se normalizan al prefijo `+502`. Los importes MXN/USD existentes se muestran como GTQ sin convertir sus valores numéricos.

- Catálogo: `https://<sitio>.web.app/<catalogo>`
- Producto: `https://<sitio>.web.app/<catalogo>/<producto>`

## Requisitos

- Node.js compatible con Angular 22 y pnpm.
- Un proyecto de Firebase con una aplicación web y Cloud Firestore habilitado.
- Firebase CLI para publicar: `npm install -g firebase-tools`.

## Configuración de Firebase

1. En Firebase Console, crea una aplicación web y copia su configuración en `src/app/environments/environment.ts`. Los valores de configuración de Firebase Web identifican el proyecto; no sustituyen las reglas de seguridad de Firestore.
2. Crea la base de datos de Firestore.
3. En una terminal, inicia sesión y selecciona el proyecto:

   ```bash
   firebase login
   firebase use --add
   ```

4. Publica las reglas para leer catálogos publicados y todos sus productos (incluidos los agotados, para mostrar su estado):

   ```bash
   firebase deploy --only firestore:rules
   ```

Si todavía no se ha configurado Firebase, la aplicación explica cómo hacerlo en vez de mostrar un catálogo vacío engañoso.

## Cargar un catálogo de ejemplo

En el primer arranque de cada navegador, la aplicación crea el catálogo y sus productos desde [`examples/catalogo-demo.json`](./examples/catalogo-demo.json), solo si `catalogs/cafe-de-barrio` todavía no existe. No reemplaza documentos existentes. El servidor de renderizado no ejecuta la carga.

La carga usa una transacción de Firestore desde el navegador. Las reglas solo permiten crear los documentos fijos del ejemplo; no habilites escrituras públicas generales. Si ya existe el catálogo, no reemplaza ni modifica sus documentos.

El JSON describe las rutas y los campos de Firestore; no es un archivo de importación directa. Después de la carga, las direcciones serán:

- Catálogo: `https://<sitio>.web.app/cafe-de-barrio`
- Producto: `https://<sitio>.web.app/cafe-de-barrio/cafe-de-origen`

Los productos agotados se muestran con las etiquetas **VENDIDO** o **AGOTADO**. Para sacar un catálogo de circulación, cambia `published` a `false`.

## Registro de pedidos para CRM

El formulario solicita nombre de quien recibe, dos teléfonos de Guatemala (8 dígitos, con o sin `+502`) y dirección de entrega. Los teléfonos se guardan normalizados como `+502########`. El navegador registra el pedido y reserva inventario en una misma transacción de Firestore; no requiere Cloud Functions ni plan Blaze. Despliega las reglas:

```bash
firebase deploy --only firestore:rules
```

Las reglas verifican que el pedido corresponda al catálogo/producto publicado, que el precio y tipo de venta coincidan con Firestore y que la creación del pedido vaya acompañada de la reserva correcta. `orderReceipts` solo expone el identificador aleatorio del pedido, sin datos personales, para reconocer reintentos sin duplicarlos. La colección `orders` solo puede consultarse desde el CRM con correo verificado por el propietario o co-propietarios del catálogo; que un catálogo sea general no concede acceso a los datos personales del pedido. Para `saleType: "unique"`, el stock queda en `0`; para otros tipos, se descuenta una unidad. Al llegar a cero, `available` pasa a `false` y la ficha permanece visible como **VENDIDO** (único) o **AGOTADO** (stock).

El CRM permite registrar contacto, estado de envío, número de guía y notas internas. Solo un pedido pendiente puede confirmarse o cancelarse. Si la venta no se confirma, el CRM cancela el pedido y restaura una unidad en la misma transacción; las reglas verifican que ambos cambios sean atómicos y evitan una devolución duplicada. Para piezas únicas también comprueban que la reserva siga correspondiendo a ese pedido.

El formulario acepta pedidos de cualquier visitante, sin inicio de sesión ni CAPTCHA. Las reglas protegen el precio y la consistencia del inventario, pero no pueden verificar la intención de compra: una persona puede enviar pedidos falsos válidos y agotar existencias o consumir la cuota gratuita de Firestore. Para reducir ese riesgo hace falta autenticación/verificación adicional o un backend confiable; Firebase Functions requiere el plan Blaze.

## Reglas de Firestore para producción

Las reglas de [`firestore.rules`](./firestore.rules) permiten leer catálogos publicados y sus productos, registrar pedidos mediante una reserva de inventario atómica y limitar la lectura de `orders` al propietario/co-propietarios verificados del catálogo. También permiten mostrar productos agotados o vendidos y rechazan el listado público de la colección raíz. Despliégalas al proyecto seleccionado:

```bash
firebase deploy --only firestore:rules
```

El envío de pedidos sigue aceptando visitantes sin inicio de sesión; la lectura de los datos personales queda restringida en Firestore. Todo campo almacenado en los documentos públicos de catálogo/producto puede ser leído por visitantes, así que no guardes ahí información privada.

## Estructura de Firestore

Usa el slug como ID del documento. Los slugs también forman parte de las rutas:

```text
catalogs/{catalogSlug}
  name: string                 requerido
  slogan: string               opcional; se muestra sobre la imagen del catálogo
  template: string             opcional; por defecto "base"
  description: string          opcional
  coverImageUrl: string        opcional; imagen de portada del catálogo
  published: boolean           requerido; true publica el catálogo

catalogs/{catalogSlug}/products/{productSlug}
  name: string                 requerido
  description: string          opcional
  price: number                requerido
  currency: string             GTQ; por defecto GTQ
  imageUrl: string             opcional
  available: boolean           requerido; true permite mostrarlo
  saleType: string             "unique" o modalidad por stock
  stockQuantity: number        requerido para pedidos; entero >= 0
  lastOrderId: string          control interno de la última reserva

orders/{requestId}
  catalogId, productId         identifican el catálogo y producto
  product                      nombre, precio GTQ y modalidad al reservar
  customer                     nombre, dos teléfonos y dirección; solo propietario/co-propietarios
  status                       "pending_crm_follow_up", "confirmed" o "cancelled"
  createdAt                    timestamp de Firestore
  contacted, contactedAt       marca y fecha de contacto (opcionales)
  shippingStatus               not_started, preparing, shipped o delivered
  trackingNumber, notes        guía y notas internas
  stockRestored                true si la cancelación devolvió el inventario

orderReceipts/{requestId}
  orderId                      comprobante mínimo para reconocer reintentos
```

`template` acepta `base` (Verde bosque, predeterminado) o una de estas diez variantes:
`alimentos` (Tomate cítrico), `ropa` (Ciruela textil), `bebidas` (Turquesa fresca),
`hogar` (Terracota cálida), `belleza` (Rosa botánico), `tecnologia` (Azul digital),
`deportes` (Cobalto activo), `juguetes` (Violeta lúdico), `plantas` (Jardín vivo) y
`joyeria` (Oro elegante). Si Firestore contiene un valor desconocido, se usa `base`.
La plantilla afecta el catálogo y su detalle de producto; el fondo de trama en canvas toma los
colores primario y de acento de esa misma variante, e intercala un motivo lineal discreto propio de
la categoría.

Ejemplo: el catálogo `verano` se crea en `catalogs/verano`; su producto `bolsa-lino` se crea en `catalogs/verano/products/bolsa-lino`. Los productos con `available` distinto de `true` siguen visibles con su estado y no aceptan pedidos. Si el catálogo no tiene documentos de productos, se presenta el estado **VACÍO**.

## Desarrollo y publicación

```bash
pnpm install
pnpm start
```

Para publicar Firebase Hosting:

```bash
pnpm build
firebase deploy --only hosting
```

`firebase.json` publica `dist/catalogo-ventas/browser` y reescribe las rutas al cliente Angular, para que los enlaces directos a catálogos y productos funcionen al recargar la página.

## Pruebas

```bash
pnpm test
pnpm test:firestore-rules
```

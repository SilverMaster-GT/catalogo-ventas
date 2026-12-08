# Cataloga

Aplicación de catálogos públicos construida con Angular Material y Firebase Firestore. Angular Material se distribuye bajo licencia MIT. Cada catálogo y cada producto tienen su propia dirección:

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

4. Publica las reglas para que solo se puedan leer catálogos y productos disponibles:

   ```bash
   firebase deploy --only firestore:rules
   ```

Si todavía no se ha configurado Firebase, la aplicación explica cómo hacerlo en vez de mostrar un catálogo vacío engañoso.

## Cargar un catálogo de ejemplo

En el primer arranque en el navegador, la aplicación crea el catálogo y sus productos desde [`examples/catalogo-demo.json`](./examples/catalogo-demo.json), solo si `catalogs/cafe-de-barrio` todavía no existe. No reemplaza documentos existentes. El servidor de renderizado no ejecuta la carga.

Las reglas de producción de este repositorio bloquean escrituras. Para permitir la carga inicial, despliega temporalmente reglas que permitan leer y crear únicamente los documentos del ejemplo. Cuando termine el primer arranque, vuelve a desplegar las reglas de producción de [`firestore.rules`](./firestore.rules), que bloquean todas las escrituras. No habilites escrituras públicas generales ni incluyas credenciales de administrador en Angular. Si la carga falla, revisa la consola del navegador y las reglas desplegadas.

El JSON describe las rutas y los campos de Firestore; no es un archivo de importación directa. Después de la carga, las direcciones serán:

- Catálogo: `https://<sitio>.web.app/cafe-de-barrio`
- Producto: `https://<sitio>.web.app/cafe-de-barrio/cafe-de-origen`

Los productos con `available: false` no se publican en la página. Para sacar un catálogo de circulación, cambia `published` a `false`.

## Reglas de Firestore para producción

Las reglas de [`firestore.rules`](./firestore.rules) permiten leer únicamente catálogos publicados y sus productos disponibles. Rechazan las escrituras y el listado de la colección raíz desde el cliente. El sitio consulta los productos con `available == true`, como exigen las reglas. Despliégalas al proyecto seleccionado:

```bash
firebase deploy --only firestore:rules
```

Administra el contenido desde Firebase Console o desde un servidor confiable con Firebase Admin SDK; nunca habilites escrituras públicas ni pongas credenciales de administrador en Angular. Todo campo almacenado en los documentos públicos de catálogo/producto puede ser leído por visitantes, así que no guardes ahí información privada.

## Estructura de Firestore

Usa el slug como ID del documento. Los slugs también forman parte de las rutas:

```text
catalogs/{catalogSlug}
  name: string                 requerido
  description: string          opcional
  coverImageUrl: string        opcional
  published: boolean           requerido; true publica el catálogo

catalogs/{catalogSlug}/products/{productSlug}
  name: string                 requerido
  description: string          opcional
  price: number                requerido
  currency: string             opcional; por defecto MXN
  imageUrl: string             opcional
  available: boolean           requerido; true permite mostrarlo
```

Ejemplo: el catálogo `verano` se crea en `catalogs/verano`; su producto `bolsa-lino` se crea en `catalogs/verano/products/bolsa-lino`. Los productos con `available` distinto de `true` no aparecen en la landing. Si no queda ninguno disponible, se presenta el estado **VACÍO**.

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
```

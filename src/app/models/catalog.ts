export const CATALOG_TEMPLATES = {
  base: 'Verde bosque',
  alimentos: 'Tomate cítrico',
  ropa: 'Ciruela textil',
  bebidas: 'Turquesa fresca',
  hogar: 'Terracota cálida',
  belleza: 'Rosa botánico',
  tecnologia: 'Azul digital',
  deportes: 'Cobalto activo',
  juguetes: 'Violeta lúdico',
  plantas: 'Jardín vivo',
  joyeria: 'Oro elegante',
} as const;

export type CatalogTemplate = keyof typeof CATALOG_TEMPLATES;

function isCatalogTemplate(value: string): value is CatalogTemplate {
  return Object.prototype.hasOwnProperty.call(CATALOG_TEMPLATES, value);
}

export function normalizeCatalogTemplate(value: unknown): CatalogTemplate {
  return typeof value === 'string' && isCatalogTemplate(value) ? value : 'base';
}

export interface Catalog {
  id: string;
  name: string;
  slogan: string;
  template: CatalogTemplate;
  description: string;
  coverImageUrl: string;
}

export type ProductSaleType = 'unique' | 'stock';
export type ProductInventoryStatus = 'available' | 'sold' | 'out_of_stock' | 'unavailable';

export interface Product {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  price: number;
  currency: string;
  saleType: ProductSaleType;
  stockQuantity: number | null;
  available: boolean;
  inventoryStatus: ProductInventoryStatus;
}

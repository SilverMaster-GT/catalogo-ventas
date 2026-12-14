export interface Catalog {
  id: string;
  name: string;
  slogan: string;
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

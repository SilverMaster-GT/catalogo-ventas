export interface Catalog {
  id: string;
  name: string;
  description: string;
  coverImageUrl: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  price: number;
  currency: string;
}

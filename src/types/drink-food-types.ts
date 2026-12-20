export interface foodDrinkInterface {
  name: string;
  cashPrice: number;
  costPrice: number;
  quantity: number;
  categoryType: string;   // e.g., food or drink
  creditPrice?: number;
  description?: string;
  categoryId: string;
  hotelId: string;
}

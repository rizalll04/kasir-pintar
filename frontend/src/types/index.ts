export interface User {
  id: number;
  name: string;
  username: string;
  role: 'admin' | 'kasir';
  is_active?: number;
  created_at?: string;
}

export interface Category {
  id: number;
  name: string;
  description?: string | null;
  product_count?: number;
}

export interface Product {
  id: number;
  category_id: number | null;
  category_name?: string | null;
  sku: string;
  barcode: string | null;
  name: string;
  cost_price: number;
  sell_price: number;
  stock: number;
  min_stock: number;
  unit: string;
  image_url: string | null;
  is_active: number;
}

export interface StockMovement {
  id: number;
  product_id: number;
  product_name: string;
  sku: string;
  unit: string;
  user_id: number;
  user_name: string;
  type: 'in' | 'out' | 'adjustment' | 'sale' | 'void';
  qty_change: number;
  stock_before: number;
  stock_after: number;
  reference_id?: string | null;
  notes?: string | null;
  created_at: string;
}

export interface StoreSettings {
  id: number;
  store_name: string;
  address: string;
  phone: string;
  receipt_footer: string;
  default_tax_enabled: number;
  default_tax_rate: number;
  paper_size: '58mm' | '80mm';
}

export type DiscountType = 'none' | 'fixed' | 'percent';
export type PaymentMethod = 'cash' | 'qris' | 'transfer' | 'ewallet' | 'card';

export interface CartItem {
  key: string;
  product_id: number | null;
  is_custom_item: boolean;
  item_name: string;
  sku?: string | null;
  unit: string;
  unit_price: number;
  cost_price: number;
  stock_max?: number;
  qty: number;
  discount_type: DiscountType;
  discount_value: number;
}

export interface HeldCart {
  id: number;
  label: string;
  cart_payload: {
    items: CartItem[];
    discount_type: DiscountType;
    discount_value: number;
    tax_enabled: boolean;
    tax_rate: number;
  };
  created_at: string;
}

export interface TransactionRecord {
  id: number;
  invoice_number: string;
  shift_id?: number | null;
  user_id: number;
  cashier_name?: string;
  subtotal: number;
  discount_type: DiscountType;
  discount_value: number;
  discount_amount: number;
  tax_enabled: number;
  tax_rate: number;
  tax_amount: number;
  grand_total: number;
  total_cost: number;
  payment_method: PaymentMethod;
  amount_paid: number;
  change_amount: number;
  status: 'completed' | 'void';
  notes?: string | null;
  created_at: string;
  items?: Array<{
    id?: number;
    product_id: number | null;
    is_custom_item: number;
    item_name: string;
    sku?: string | null;
    unit: string;
    cost_price: number;
    unit_price: number;
    qty: number;
    discount_type: DiscountType;
    discount_value: number;
    discount_amount: number;
    subtotal: number;
  }>;
}

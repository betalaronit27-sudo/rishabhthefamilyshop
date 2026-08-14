import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getStockForSize } from '../productStock';

export interface Product {
  id: string;
  name: string;
  price: number;
  mrp_price?: number | null;
  current_price?: number;
  discount_percentage?: string | null;
  mrp?: number;
  compareAtPrice?: number;
  originalPrice?: number;
  category: string;
  kidsGender?: 'boys' | 'girls';
  imageUrl: string;
  images?: string[];
  sizes?: string[];
  selectedSize?: string;
  stock?: number;
  sizeStock?: Record<string, number>;
  description?: string;
  dateAdded?: string;
  videoUrl?: string;
  material?: string;
  color?: string;
  fit?: string;
  care?: string;
  occasion?: string;
  reviews?: ProductReview[];
  [key: string]: any;
}

export interface ProductReview {
  id: string;
  orderId: string;
  productId: string;
  customerName: string;
  rating: number;
  experience: string;
  createdAt: string;
}

export interface Order {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  address: string;
  shippingAddress?: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
  paymentMethod?: 'prepaid' | 'cod';
  payment?: unknown;
  shipment?: unknown;
  lifecycleStatus?: 'placed' | 'cancelled' | 'return_requested' | 'returned';
  cancellation?: unknown;
  returnRequest?: unknown;
  refund?: unknown;
  items: (Product & { quantity: number })[];
  total: number;
  date: string;
  isNew?: boolean;
  status?: string;
}

export interface CustomerMessage {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  orderNo?: string;
  message: string;
  date: string;
  status?: string;
}

interface ShopState {
  cart: (Product & { quantity: number })[];
  isCartOpen: boolean;
  searchQuery: string;
  products: Product[];
  orders: Order[];
  messages: CustomerMessage[];
  setCartOpen: (open: boolean) => void;
  addToCart: (product: Product) => void;
  removeFromCart: (id: string) => void;
  updateCartQuantity: (id: string, delta: number, selectedSize?: string) => void;
  clearCart: () => void;
  setSearchQuery: (query: string) => void;
  setProducts: (products: Product[]) => void;
  setOrders: (orders: Order[]) => void;
  setMessages: (messages: CustomerMessage[]) => void;
}

export const useStore = create<ShopState>()(
  persist(
    (set) => ({
      cart: [],
      isCartOpen: false,
      searchQuery: '',
      products: [],
      orders: [],
      messages: [],
      setCartOpen: (open) => set({ isCartOpen: open }),
      addToCart: (product) =>
        set((state) => {
          const stock = getStockForSize(product, product.selectedSize);
          if (stock <= 0) {
            return state;
          }

          const existing = state.cart.find((item) => item.id === product.id && item.selectedSize === product.selectedSize);
          if (existing) {
            if (existing.quantity >= stock) {
              return state;
            }

            return {
              cart: state.cart.map((item) =>
                item.id === product.id && item.selectedSize === product.selectedSize ? { ...item, quantity: item.quantity + 1 } : item
              ),
            };
          }
          return { cart: [...state.cart, { ...product, quantity: 1 }], isCartOpen: true };
        }),
      removeFromCart: (id) =>
        set((state) => ({
          cart: state.cart.filter((item) => item.id !== id),
        })),
      updateCartQuantity: (id, delta, selectedSize) =>
        set((state) => {
          return {
            cart: state.cart
              .map((item) => {
                if (item.id !== id || item.selectedSize !== selectedSize) {
                  return item;
                }

                const stock = getStockForSize(item, item.selectedSize);
                return { ...item, quantity: Math.min(item.quantity + delta, stock) };
              })
              .filter((item) => item.quantity > 0),
          };
        }),
      clearCart: () => set({ cart: [] }),
      setSearchQuery: (query) => set({ searchQuery: query }),
      setProducts: (products) => set({ products }),
      setOrders: (orders) => set({ orders }),
      setMessages: (messages) => set({ messages }),
    }),
    {
      name: 'shop-storage', // name of the item in the storage (must be unique)
      partialize: (state) => ({
        cart: state.cart,
        isCartOpen: state.isCartOpen,
        searchQuery: state.searchQuery,
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<ShopState> | undefined;

        return {
          ...currentState,
          cart: persisted?.cart ?? currentState.cart,
          isCartOpen: persisted?.isCartOpen ?? currentState.isCartOpen,
          searchQuery: persisted?.searchQuery ?? currentState.searchQuery,
        };
      },
    }
  )
);

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { CartItem, WishlistItem } from '../types';
import {
  CART_STORAGE_KEY,
  WISHLIST_STORAGE_KEY,
  addItemToCart,
  calculateCartSummary,
  parseStoredJson,
  removeCartItem,
  toggleWishlistItem,
  updateCartQuantity,
} from '../utils/cart';

interface StoreContextValue {
  cartItems: CartItem[];
  wishlistItems: WishlistItem[];
  cartCount: number;
  wishlistCount: number;
  cartSubtotal: number;
  addToCart: (item: CartItem) => void;
  updateQuantity: (productId: string, size: string | null, quantity: number) => void;
  removeFromCart: (productId: string, size: string | null) => void;
  clearCart: () => void;
  toggleWishlist: (item: WishlistItem) => boolean;
  isInWishlist: (productId: string) => boolean;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function readLocalStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    return parseStoredJson<T>(window.localStorage.getItem(key), fallback);
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    readLocalStorage<CartItem[]>(CART_STORAGE_KEY, []),
  );
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>(() =>
    readLocalStorage<WishlistItem[]>(WISHLIST_STORAGE_KEY, []),
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors in private browsing modes
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistItems));
    } catch {
      // Ignore storage quota errors in private browsing modes
    }
  }, [wishlistItems]);

  const addToCart = useCallback((item: CartItem) => {
    setCartItems((prev) => addItemToCart(prev, item));
  }, []);

  const updateQuantity = useCallback(
    (productId: string, size: string | null, quantity: number) => {
      setCartItems((prev) => updateCartQuantity(prev, productId, size, quantity));
    },
    [],
  );

  const removeFromCart = useCallback((productId: string, size: string | null) => {
    setCartItems((prev) => removeCartItem(prev, productId, size));
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const toggleWishlist = useCallback((candidate: WishlistItem): boolean => {
    let added = false;
    setWishlistItems((prev) => {
      const result = toggleWishlistItem(prev, candidate);
      added = result.added;
      return result.items;
    });
    return added;
  }, []);

  const isInWishlist = useCallback(
    (productId: string) => wishlistItems.some((item) => item.productId === productId),
    [wishlistItems],
  );

  const summary = useMemo(() => calculateCartSummary(cartItems), [cartItems]);

  const value = useMemo<StoreContextValue>(
    () => ({
      cartItems,
      wishlistItems,
      cartCount: summary.itemCount,
      wishlistCount: wishlistItems.length,
      cartSubtotal: summary.subtotal,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isInWishlist,
    }),
    [
      cartItems,
      wishlistItems,
      summary.itemCount,
      summary.subtotal,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isInWishlist,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return ctx;
}

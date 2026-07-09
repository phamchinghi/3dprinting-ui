import { createContext, useContext, useState, useMemo, useCallback, useEffect, type ReactNode } from 'react';
import type { CartItem, Product } from '@/types';
import { useAuth } from './AuthContext';

interface CartContext {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  addItem: (product: Product, qty?: number) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, qty: number) => void;
  clear: () => void;
}

const CartContext = createContext<CartContext | undefined>(undefined);

const GUEST_STORAGE_KEY = 'tini-3d-cart';

const getStorageKey = (userId?: string): string => {
  return userId ? `tini-3d-cart-${userId}` : GUEST_STORAGE_KEY;
};

const loadInitial = (userId?: string): CartItem[] => {
  try {
    const key = getStorageKey(userId);
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
};

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const userId = user?.id;
  const [items, setItems] = useState<CartItem[]>(() => loadInitial(userId));

  const persist = (next: CartItem[], currentUserId?: string) => {
    setItems(next);
    try {
      const key = getStorageKey(currentUserId ?? userId);
      localStorage.setItem(key, JSON.stringify(next));
    } catch { /* ignore */ }
  };

  useEffect(() => {
    if (!userId) {
      // Logout: switch back to guest cart
      const guestItems = loadInitial(undefined);
      setItems(guestItems);
      return;
    }

    // Login: merge guest cart into user cart
    const guestItems = loadInitial(undefined);
    const userItems = loadInitial(userId);

    if (guestItems.length > 0) {
      // Merge: add guest items to user cart, avoiding duplicates
      const merged = [...userItems];
      for (const guestItem of guestItems) {
        const existing = merged.find((i) => i.product.id === guestItem.product.id);
        if (existing) {
          existing.quantity += guestItem.quantity;
        } else {
          merged.push(guestItem);
        }
      }

      setItems(merged);
      try {
        // Save merged cart to user key
        const userKey = getStorageKey(userId);
        localStorage.setItem(userKey, JSON.stringify(merged));
        // Clear guest cart
        localStorage.removeItem(GUEST_STORAGE_KEY);
      } catch { /* ignore */ }
    } else {
      // No guest items, just load user cart
      setItems(userItems);
    }
  }, [userId]);

  const addItem = useCallback((product: Product, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      const next = existing
        ? prev.map((i) => (i.product.id === product.id ? { ...i, quantity: i.quantity + qty } : i))
        : [...prev, { product, quantity: qty }];
      try {
        const key = getStorageKey(userId);
        localStorage.setItem(key, JSON.stringify(next));
      } catch { /* ignore */ }
      return next;
    });
  }, [userId]);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => {
      const next = prev.filter((i) => i.product.id !== productId);
      try {
        const key = getStorageKey(userId);
        localStorage.setItem(key, JSON.stringify(next));
      } catch { /* ignore */ }
      return next;
    });
  }, [userId]);

  const updateQuantity = useCallback((productId: string, qty: number) => {
    setItems((prev) => {
      const next = prev
        .map((i) => (i.product.id === productId ? { ...i, quantity: Math.max(1, qty) } : i))
        .filter((i) => i.quantity > 0);
      try {
        const key = getStorageKey(userId);
        localStorage.setItem(key, JSON.stringify(next));
      } catch { /* ignore */ }
      return next;
    });
  }, [userId]);

  const clear = useCallback(() => {
    setItems([]);
    try {
      const key = getStorageKey(userId);
      localStorage.setItem(key, JSON.stringify([]));
    } catch { /* ignore */ }
  }, [userId]);

  const value = useMemo<CartContext>(() => {
    const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
    return { items, itemCount, subtotal, addItem, removeItem, updateQuantity, clear };
  }, [items, addItem, removeItem, updateQuantity, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = (): CartContext => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
};

import { useSyncExternalStore } from "react";

// The cart only remembers which dishes and how many. Prices always come from the menu,
// and the final bill is worked out by the database when the order is placed.
export type Cart = Record<string, number>;

const KEY = "scf-cart-v1";
const EMPTY: Cart = {};
const MAX_QTY = 20;

let cache: Cart | null = null;
const listeners = new Set<() => void>();

function read(): Cart {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    const next: Cart = {};
    if (parsed && typeof parsed === "object") {
      for (const [id, qty] of Object.entries(parsed)) {
        if (typeof qty === "number" && qty > 0) next[id] = Math.min(MAX_QTY, Math.floor(qty));
      }
    }
    cache = next;
  } catch {
    cache = {};
  }
  return cache;
}

function write(next: Cart) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable (private mode); the cart then lasts for this visit only.
  }
  listeners.forEach((l) => l());
}

export const cartActions = {
  setQuantity(foodId: string, quantity: number) {
    const next = { ...read() };
    if (quantity <= 0) delete next[foodId];
    else next[foodId] = Math.min(MAX_QTY, quantity);
    write(next);
  },
  add(foodId: string) {
    cartActions.setQuantity(foodId, (read()[foodId] ?? 0) + 1);
  },
  remove(foodId: string) {
    cartActions.setQuantity(foodId, 0);
  },
  clear() {
    write({});
  },
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useCart() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const cartCount = (cart: Cart) => Object.values(cart).reduce((a, b) => a + b, 0);
export const CART_MAX_QTY = MAX_QTY;

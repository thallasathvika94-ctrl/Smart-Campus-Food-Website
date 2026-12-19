import { useSuspenseQuery } from "@tanstack/react-query";

import { useCart } from "@/lib/cart";
import { menuQuery } from "@/lib/queries";

/** The cart joined with the current menu: live names, prices and availability. */
export function useCartLines() {
  const { data } = useSuspenseQuery(menuQuery);
  const cart = useCart();
  const byId = new Map(data.items.map((i) => [i.id, i]));
  const lines = Object.entries(cart).map(([id, quantity]) => {
    const item = byId.get(id);
    return { id, quantity, item, orderable: Boolean(item?.available) };
  });
  const orderable = lines.filter((l) => l.orderable);
  const total = orderable.reduce((sum, l) => sum + (l.item?.price ?? 0) * l.quantity, 0);
  const prepMinutes = orderable.reduce((max, l) => Math.max(max, l.item?.prep_minutes ?? 0), 0);
  return { lines, total, prepMinutes, blocked: lines.some((l) => !l.orderable) };
}

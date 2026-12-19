import { Minus, Plus } from "lucide-react";

import { CART_MAX_QTY } from "@/lib/cart";

export function QuantityStepper({
  name,
  quantity,
  onChange,
}: {
  name: string;
  quantity: number;
  onChange: (next: number) => void;
}) {
  const button =
    "flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/85 disabled:opacity-40";
  return (
    <div className="inline-flex items-center gap-2 rounded-full bg-secondary p-1">
      <button type="button" className={button} onClick={() => onChange(quantity - 1)} aria-label={`Remove one ${name}`}>
        <Minus className="size-4" />
      </button>
      <span className="min-w-5 text-center text-sm font-bold tabular-nums" aria-label={`${quantity} in cart`}>
        {quantity}
      </span>
      <button
        type="button"
        className={button}
        onClick={() => onChange(quantity + 1)}
        disabled={quantity >= CART_MAX_QTY}
        aria-label={`Add one ${name}`}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Banknote, Loader2, QrCode } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { EmptyState, PageHeader } from "@/components/page-header";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCartLines } from "@/hooks/use-cart-lines";
import { supabase } from "@/integrations/supabase/client";
import { cartActions } from "@/lib/cart";
import { inr, timeLabel } from "@/lib/format";
import { menuQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout | Smart Campus Food" },
      { name: "description", content: "Choose your pickup time and place your canteen order." },
      { property: "og:title", content: "Checkout | Smart Campus Food" },
      { property: "og:description", content: "Choose your pickup time and place your canteen order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(menuQuery),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: CheckoutPage,
});

const SLOT_MINUTES = 15;

/** Pickup times for the next three hours, in 15-minute steps. */
function pickupSlots(now: Date) {
  const step = SLOT_MINUTES * 60_000;
  const first = Math.ceil((now.getTime() + step) / step) * step;
  return Array.from({ length: 12 }, (_, i) => new Date(first + i * step).toISOString());
}

function CheckoutPage() {
  const { lines, total, prepMinutes, blocked } = useCartLines();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const slots = useMemo(() => pickupSlots(new Date()), []);
  const [pickup, setPickup] = useState("asap");
  const [method, setMethod] = useState("cash");

  const place = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("place_order", {
        p_items: lines.map((l) => ({ food_id: l.id, quantity: l.quantity })),
        // "As soon as possible" is stored as no pickup time.
        p_pickup_time: (pickup === "asap" ? null : pickup) as string,
        p_payment_method: method,
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: (orderId) => {
      cartActions.clear();
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      void queryClient.invalidateQueries({ queryKey: ["queue"] });
      toast.success("Order placed! Here is your token.");
      void navigate({ to: "/tracking/$orderId", params: { orderId } });
    },
    onError: (e) => {
      toast.error(e.message);
      void queryClient.invalidateQueries({ queryKey: ["menu"] });
    },
  });

  if (lines.length === 0 && !place.isSuccess) {
    return (
      <>
        <PageHeader title="Checkout" />
        <EmptyState
          title="Nothing to check out"
          description="Your cart is empty."
          action={
            <Button asChild variant="brand">
              <Link to="/menu">Browse the menu</Link>
            </Button>
          }
        />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Checkout" description="One last look, then we'll hand you a token." />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <section className="rounded-2xl border bg-card p-5 shadow-card">
            <h2 className="text-lg font-bold">When will you collect it?</h2>
            <div className="mt-4 max-w-xs space-y-1.5">
              <Label htmlFor="pickup">Pickup time</Label>
              <Select value={pickup} onValueChange={setPickup}>
                <SelectTrigger id="pickup">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asap">As soon as it's ready</SelectItem>
                  {slots.map((slot) => (
                    <SelectItem key={slot} value={slot}>
                      {timeLabel(slot)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              This order takes about {prepMinutes} minutes to prepare once the kitchen starts on it.
            </p>
          </section>

          <section className="rounded-2xl border bg-card p-5 shadow-card">
            <h2 className="text-lg font-bold">How will you pay at the counter?</h2>
            <RadioGroup value={method} onValueChange={setMethod} className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                { value: "cash", label: "Cash", hint: "Pay when you collect", icon: Banknote },
                { value: "upi", label: "UPI", hint: "Scan the code at the counter", icon: QrCode },
              ].map((option) => (
                <Label
                  key={option.value}
                  htmlFor={`pay-${option.value}`}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border p-4 has-[[data-state=checked]]:border-brand has-[[data-state=checked]]:bg-brand-soft"
                >
                  <RadioGroupItem id={`pay-${option.value}`} value={option.value} />
                  <option.icon className="size-5 text-primary" />
                  <span>
                    <span className="block font-semibold">{option.label}</span>
                    <span className="block text-xs font-normal text-muted-foreground">{option.hint}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </section>
        </div>

        <aside className="h-fit rounded-2xl border bg-card p-5 shadow-card">
          <h2 className="text-lg font-bold">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            {lines.map((l) => (
              <div key={l.id} className="flex justify-between gap-3">
                <dt className="min-w-0 truncate text-muted-foreground">
                  {l.quantity} × {l.item?.name ?? "Unavailable item"}
                </dt>
                <dd className="tabular-nums">{l.orderable ? inr((l.item?.price ?? 0) * l.quantity) : "–"}</dd>
              </div>
            ))}
            <div className="flex justify-between border-t pt-3 text-base font-bold">
              <dt>Total to pay</dt>
              <dd className="tabular-nums">{inr(total)}</dd>
            </div>
          </dl>
          {blocked && (
            <p className="mt-3 text-sm font-medium text-destructive">
              Something in your cart is no longer available.{" "}
              <Link to="/cart" className="underline">
                Update your cart
              </Link>
            </p>
          )}
          <Button
            variant="brand"
            size="lg"
            className="mt-5 w-full"
            disabled={blocked || place.isPending || place.isSuccess}
            onClick={() => place.mutate()}
          >
            {place.isPending && <Loader2 className="animate-spin" />}
            {place.isPending ? "Placing your order…" : "Place order"}
          </Button>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            You can cancel until the canteen accepts your order.
          </p>
        </aside>
      </div>
    </>
  );
}

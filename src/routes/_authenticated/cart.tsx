import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Trash2, UtensilsCrossed } from "lucide-react";

import { EmptyState, PageHeader } from "@/components/page-header";
import { QuantityStepper } from "@/components/quantity-stepper";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { useCartLines } from "@/hooks/use-cart-lines";
import { cartActions } from "@/lib/cart";
import { inr } from "@/lib/format";
import { menuQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/cart")({
  head: () => ({
    meta: [
      { title: "Your cart | Smart Campus Food" },
      { name: "description", content: "Review the dishes in your cart, change quantities and see your total bill." },
      { property: "og:title", content: "Your cart | Smart Campus Food" },
      { property: "og:description", content: "Review the dishes in your cart, change quantities and see your total bill." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(menuQuery),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: CartPage,
});

function CartPage() {
  const { lines, total, blocked } = useCartLines();

  if (lines.length === 0) {
    return (
      <>
        <PageHeader title="Your cart" />
        <EmptyState
          title="Your cart is empty"
          description="Add a few dishes from the menu to get started."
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
      <PageHeader title="Your cart" description="Change quantities or remove dishes before you check out." />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <ul className="space-y-3">
          {lines.map(({ id, quantity, item, orderable }) => (
            <li
              key={id}
              className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-2xl border bg-card p-3 shadow-card sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]"
            >
              <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-secondary">
                {item?.image ? (
                  <img src={item.image} alt="" className="size-full object-cover" />
                ) : (
                  <div className="flex size-full items-center justify-center text-muted-foreground">
                    <UtensilsCrossed />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-bold">{item?.name ?? "No longer on the menu"}</p>
                {orderable && item ? (
                  <p className="text-sm text-muted-foreground">{inr(item.price)} each</p>
                ) : (
                  <p className="text-sm font-medium text-destructive">
                    Not available right now. Remove it to continue.
                  </p>
                )}
              </div>
              <div className="col-span-2 flex items-center justify-between gap-4 sm:col-span-1 sm:contents">
                {orderable && item ? (
                  <QuantityStepper
                    name={item.name}
                    quantity={quantity}
                    onChange={(next) => cartActions.setQuantity(id, next)}
                  />
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  {orderable && item && (
                    <p className="w-16 text-right font-bold tabular-nums">{inr(item.price * quantity)}</p>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => cartActions.remove(id)}
                    aria-label={`Remove ${item?.name ?? "item"} from cart`}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit rounded-2xl border bg-card p-5 shadow-card">
          <h2 className="text-lg font-bold">Your bill</h2>
          <dl className="mt-4 space-y-2 text-sm">
            {lines
              .filter((l) => l.orderable)
              .map((l) => (
                <div key={l.id} className="flex justify-between gap-3">
                  <dt className="min-w-0 truncate text-muted-foreground">
                    {l.quantity} × {l.item?.name}
                  </dt>
                  <dd className="tabular-nums">{inr((l.item?.price ?? 0) * l.quantity)}</dd>
                </div>
              ))}
            <div className="flex justify-between border-t pt-3 text-base font-bold">
              <dt>Total</dt>
              <dd className="tabular-nums">{inr(total)}</dd>
            </div>
          </dl>
          {blocked ? (
            <Button variant="brand" size="lg" className="mt-5 w-full" disabled>
              Proceed to checkout
            </Button>
          ) : (
            <Button asChild variant="brand" size="lg" className="mt-5 w-full">
              <Link to="/checkout">
                Proceed to checkout <ArrowRight />
              </Link>
            </Button>
          )}
          <Button asChild variant="ghost" className="mt-2 w-full">
            <Link to="/menu">Add more dishes</Link>
          </Button>
        </aside>
      </div>
    </>
  );
}

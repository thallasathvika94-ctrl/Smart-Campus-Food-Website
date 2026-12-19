import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Clock, Plus, Search, UtensilsCrossed } from "lucide-react";

import { EmptyState, PageHeader } from "@/components/page-header";
import { QuantityStepper } from "@/components/quantity-stepper";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cartActions, cartCount, useCart } from "@/lib/cart";
import { inr } from "@/lib/format";
import { menuQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/menu")({
  validateSearch: (s: Record<string, unknown>): { q?: string; cat?: string } => {
    const q = s["q"];
    const cat = s["cat"];
    return {
      ...(typeof q === "string" && q ? { q: q.slice(0, 60) } : {}),
      ...(typeof cat === "string" && cat ? { cat } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Menu | Smart Campus Food" },
      { name: "description", content: "Browse today's canteen menu, search dishes and add them to your cart." },
      { property: "og:title", content: "Menu | Smart Campus Food" },
      { property: "og:description", content: "Browse today's canteen menu, search dishes and add them to your cart." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(menuQuery),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: MenuPage,
});

function MenuPage() {
  const { data } = useSuspenseQuery(menuQuery);
  const { q = "", cat } = Route.useSearch();
  const navigate = Route.useNavigate();
  const cart = useCart();

  const term = q.trim().toLowerCase();
  const items = data.items.filter(
    (item) =>
      (!cat || item.category_id === cat) &&
      (!term || item.name.toLowerCase().includes(term) || item.description.toLowerCase().includes(term)),
  );
  const priceOf = new Map(data.items.map((i) => [i.id, i.price]));
  const count = cartCount(cart);
  const total = Object.entries(cart).reduce((sum, [id, qty]) => sum + (priceOf.get(id) ?? 0) * qty, 0);

  const chip = (active: boolean) =>
    cn(
      "rounded-full border px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "bg-card text-foreground hover:border-primary/40",
    );

  return (
    <div className={count > 0 ? "pb-24" : undefined}>
      <PageHeader title="Today's menu" description="Add what you fancy. You pay at the counter when you collect." />

      <div className="mb-6 space-y-3">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search food"
            placeholder="Search biryani, dosa, tea…"
            className="h-11 rounded-full bg-card pl-9"
            value={q}
            onChange={(e) =>
              void navigate({
                search: (prev) => {
                  const { q: _old, ...rest } = prev;
                  return e.target.value ? { ...rest, q: e.target.value } : rest;
                },
                replace: true,
              })
            }
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by category">
          <Link to="/menu" search={(prev) => ({ ...(prev.q ? { q: prev.q } : {}) })} className={chip(!cat)}>
            All
          </Link>
          {data.categories.map((c) => (
            <Link
              key={c.id}
              to="/menu"
              search={(prev) => ({ ...(prev.q ? { q: prev.q } : {}), cat: c.id })}
              className={chip(cat === c.id)}
            >
              {c.category_name}
            </Link>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Nothing matches"
          description="Try another word or pick a different category."
          action={
            <Button asChild variant="outline">
              <Link to="/menu">Show everything</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const qty = cart[item.id] ?? 0;
            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-card"
              >
                <div className="relative aspect-[4/3] bg-secondary">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      className={cn("size-full object-cover", !item.available && "opacity-50 grayscale")}
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted-foreground">
                      <UtensilsCrossed className="size-10" />
                    </div>
                  )}
                  {!item.available && (
                    <span className="absolute top-3 left-3 rounded-full bg-navy-deep px-3 py-1 text-xs font-semibold text-primary-foreground">
                      Sold out
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg leading-tight font-bold">{item.name}</h2>
                    <p className="font-display text-lg font-extrabold text-primary">{inr(item.price)}</p>
                  </div>
                  <p className="mt-1 flex-1 text-sm text-muted-foreground">{item.description}</p>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="size-3.5" />
                      about {item.prep_minutes} min
                    </span>
                    {!item.available ? (
                      <Button size="sm" variant="secondary" disabled>
                        Unavailable
                      </Button>
                    ) : qty > 0 ? (
                      <QuantityStepper
                        name={item.name}
                        quantity={qty}
                        onChange={(next) => cartActions.setQuantity(item.id, next)}
                      />
                    ) : (
                      <Button
                        size="sm"
                        variant="brand"
                        className="rounded-full"
                        onClick={() => cartActions.add(item.id)}
                        aria-label={`Add ${item.name} to cart`}
                      >
                        <Plus />
                        Add
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {count > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-30 px-4">
          <Link
            to="/cart"
            className="mx-auto flex max-w-md items-center justify-between gap-4 rounded-full bg-navy-deep py-3 pr-3 pl-6 text-primary-foreground shadow-pop"
          >
            <span className="text-sm font-medium">
              {count} {count === 1 ? "item" : "items"} · <strong>{inr(total)}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground">
              View cart <ArrowRight className="size-4" />
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}

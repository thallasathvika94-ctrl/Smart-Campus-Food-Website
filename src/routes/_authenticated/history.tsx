import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Star } from "lucide-react";

import { CancelOrderButton } from "@/components/cancel-order-button";
import { EmptyState, PageHeader } from "@/components/page-header";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { dateTimeLabel, inr, tokenLabel } from "@/lib/format";
import { canCancel, isActiveStatus } from "@/lib/order-rules";
import { myOrdersQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({
    meta: [
      { title: "My orders | Smart Campus Food" },
      { name: "description", content: "Your past and current canteen orders, with tokens, totals and status." },
      { property: "og:title", content: "My orders | Smart Campus Food" },
      { property: "og:description", content: "Your past and current canteen orders, with tokens, totals and status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(myOrdersQuery(context.me.id)),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: HistoryPage,
});

function HistoryPage() {
  const { me } = Route.useRouteContext();
  const { data: orders } = useSuspenseQuery(myOrdersQuery(me.id));

  return (
    <>
      <PageHeader title="My orders" description="Track what's cooking and look back at what you've had." />
      {orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="Your orders will appear here once you place one."
          action={
            <Button asChild variant="brand">
              <Link to="/menu">Order something</Link>
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {orders.map((order) => (
            <li key={order.id} className="rounded-2xl border bg-card p-4 shadow-card sm:p-5">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="font-display text-2xl font-extrabold text-primary">
                    {order.queue ? tokenLabel(order.queue.token_number) : "–"}
                  </p>
                  <p className="text-xs text-muted-foreground">{dateTimeLabel(order.created_at)}</p>
                </div>
                <StatusBadge status={order.status} />
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {order.order_items.map((i) => `${i.quantity} × ${i.item_name}`).join(", ")}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                <p className="font-bold tabular-nums">{inr(order.total_amount)}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {order.feedback && (
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground">
                      <Star className="size-4 fill-brand text-brand" />
                      You rated {order.feedback.rating}/5
                    </span>
                  )}
                  {canCancel(order.status) && <CancelOrderButton orderId={order.id} size="sm" />}
                  {order.status === "completed" && !order.feedback && (
                    <Button asChild size="sm" variant="outline">
                      <Link to="/feedback/$orderId" params={{ orderId: order.id }}>
                        Rate it
                      </Link>
                    </Button>
                  )}
                  <Button asChild size="sm" variant={isActiveStatus(order.status) ? "brand" : "secondary"}>
                    <Link to="/tracking/$orderId" params={{ orderId: order.id }}>
                      {isActiveStatus(order.status) ? "Track order" : "View details"}
                    </Link>
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

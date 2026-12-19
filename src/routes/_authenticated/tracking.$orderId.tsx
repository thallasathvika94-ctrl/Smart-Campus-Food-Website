import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Check, Clock, Star, Users } from "lucide-react";

import { CancelOrderButton } from "@/components/cancel-order-button";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { dateTimeLabel, inr, timeLabel, tokenLabel } from "@/lib/format";
import {
  ORDER_STEPS,
  STATUS_LABEL,
  canCancel,
  isActiveStatus,
  progressPercent,
  queuePosition,
} from "@/lib/order-rules";
import { orderDetailQuery, queueQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/tracking/$orderId")({
  head: () => ({
    meta: [
      { title: "Track your order | Smart Campus Food" },
      { name: "description", content: "Follow your canteen order live: token, progress, queue position and waiting time." },
      { property: "og:title", content: "Track your order | Smart Campus Food" },
      { property: "og:description", content: "Follow your canteen order live: token, progress, queue position and waiting time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(orderDetailQuery(params.orderId)),
      context.queryClient.ensureQueryData(queueQuery),
    ]);
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: TrackingPage,
});

const STEP_HINT = {
  placed: "Waiting for the canteen to accept it",
  accepted: "The canteen has your order",
  preparing: "The kitchen is cooking it now",
  ready: "Show your token at the counter",
  completed: "Collected. Enjoy your meal!",
  rejected: "",
  cancelled: "",
} as const;

function TrackingPage() {
  const { orderId } = Route.useParams();
  const { data: order } = useSuspenseQuery(orderDetailQuery(orderId));
  const { data: queue } = useSuspenseQuery(queueQuery);

  const stopped = order.status === "rejected" || order.status === "cancelled";
  const currentIndex = ORDER_STEPS.indexOf(order.status);
  const position = queuePosition(queue, order.id);
  const reachedAt = new Map(order.order_status_history.map((h) => [h.status, h.updated_at]));
  const token = order.queue?.token_number;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="bg-hero overflow-hidden rounded-3xl p-6 text-primary-foreground shadow-pop sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="text-sm font-medium text-primary-foreground/70">Your token</p>
            <p className="font-display text-6xl leading-none font-extrabold text-brand sm:text-7xl" data-testid="token">
              {token ? tokenLabel(token) : "–"}
            </p>
            <p className="mt-3 text-sm text-primary-foreground/70">
              Order {order.id.slice(0, 8).toUpperCase()} · placed {dateTimeLabel(order.created_at)}
            </p>
          </div>
          <div className="text-right">
            <StatusBadge status={order.status} className="px-3 py-1.5 text-sm" />
            <p className="mt-2 max-w-52 text-sm text-primary-foreground/80" aria-live="polite">
              {stopped
                ? order.status === "rejected"
                  ? "The canteen could not take this order."
                  : "You cancelled this order."
                : STEP_HINT[order.status]}
            </p>
          </div>
        </div>

        {!stopped && (
          <div className="mt-6">
            <Progress
              value={progressPercent(order.status)}
              aria-label="Preparation progress"
              className="h-2.5 bg-primary-foreground/15 [&>div]:bg-brand"
            />
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <Stat
                icon={Users}
                label="Orders ahead of you"
                value={position ? String(position.ahead) : "–"}
              />
              <Stat
                icon={Clock}
                label="Estimated wait"
                value={
                  order.status === "ready"
                    ? "Ready now"
                    : position
                      ? `about ${position.minutes} min`
                      : "–"
                }
              />
              <Stat
                icon={Clock}
                label="Pickup time"
                value={order.pickup_time ? timeLabel(order.pickup_time) : "As soon as it's ready"}
              />
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border bg-card p-5 shadow-card">
          <h2 className="text-lg font-bold">Progress</h2>
          <ol className="mt-5">
            {ORDER_STEPS.map((step, i) => {
              const at = reachedAt.get(step);
              const done = stopped ? Boolean(at) : i <= currentIndex;
              const current = !stopped && i === currentIndex && isActiveStatus(order.status);
              return (
                <li key={step} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < ORDER_STEPS.length - 1 && (
                    <span
                      className={cn(
                        "absolute top-8 left-4 h-[calc(100%-2rem)] w-0.5 -translate-x-1/2",
                        done && i < currentIndex ? "bg-brand" : "bg-border",
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      "z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                      done ? "bg-brand text-brand-foreground" : "bg-secondary text-muted-foreground",
                      current && "animate-pulse-ring",
                    )}
                  >
                    {done ? <Check className="size-4" /> : i + 1}
                  </span>
                  <div className="min-w-0 pt-1">
                    <p className={cn("font-semibold", !done && "text-muted-foreground")}>
                      {STATUS_LABEL[step]}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {at ? timeLabel(at) : current ? "In progress" : "Not yet"}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="h-fit rounded-2xl border bg-card p-5 shadow-card">
          <h2 className="text-lg font-bold">Your order</h2>
          <dl className="mt-4 space-y-2 text-sm">
            {order.order_items.map((item) => (
              <div key={item.id} className="flex justify-between gap-3">
                <dt className="min-w-0 truncate">
                  {item.quantity} × {item.item_name}
                </dt>
                <dd className="tabular-nums">{inr(item.price * item.quantity)}</dd>
              </div>
            ))}
            <div className="flex justify-between border-t pt-3 text-base font-bold">
              <dt>Total</dt>
              <dd className="tabular-nums">{inr(order.total_amount)}</dd>
            </div>
          </dl>
          {order.payments && (
            <p className="mt-3 text-sm text-muted-foreground">
              {order.payments.payment_status === "paid"
                ? "Paid"
                : order.payments.payment_status === "cancelled"
                  ? "No payment due"
                  : "Pay at the counter"}{" "}
              · {order.payments.payment_method === "upi" ? "UPI" : "Cash"}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {canCancel(order.status) && <CancelOrderButton orderId={order.id} />}
            {order.status === "completed" && !order.feedback && (
              <Button asChild variant="brand">
                <Link to="/feedback/$orderId" params={{ orderId: order.id }}>
                  <Star />
                  Rate this order
                </Link>
              </Button>
            )}
            <Button asChild variant="ghost">
              <Link to="/history">All my orders</Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-primary-foreground/10 p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium text-primary-foreground/70">
        <Icon className="size-3.5" />
        {label}
      </p>
      <p className="mt-1 font-display text-xl font-bold">{value}</p>
    </div>
  );
}

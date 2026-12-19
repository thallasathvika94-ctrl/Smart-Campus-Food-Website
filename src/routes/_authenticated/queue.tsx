import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";

import { PageHeader } from "@/components/page-header";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { tokenLabel } from "@/lib/format";
import { queueBoard, queuePosition, type QueueEntry } from "@/lib/order-rules";
import { myOrdersQuery, queueQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/queue")({
  head: () => ({
    meta: [
      { title: "Live queue | Smart Campus Food" },
      { name: "description", content: "See which token is being served now, what's being prepared and who is next." },
      { property: "og:title", content: "Live queue | Smart Campus Food" },
      { property: "og:description", content: "See which token is being served now, what's being prepared and who is next." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(queueQuery),
      context.queryClient.ensureQueryData(myOrdersQuery(context.me.id)),
    ]);
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: QueuePage,
});

function QueuePage() {
  const { me } = Route.useRouteContext();
  const { data: queue } = useSuspenseQuery(queueQuery);
  const { data: myOrders } = useSuspenseQuery(myOrdersQuery(me.id));
  const board = queueBoard(queue);
  const mine = new Set(myOrders.map((o) => o.id));
  const myEntries = queue.filter((e) => mine.has(e.order_id));

  return (
    <>
      <PageHeader title="Live queue" description="This board updates by itself. No need to refresh." />

      <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <section className="bg-hero rounded-3xl p-6 text-primary-foreground shadow-pop sm:p-8">
          <p className="text-sm font-medium text-primary-foreground/70">Now serving</p>
          <p className="font-display text-7xl leading-none font-extrabold text-brand sm:text-8xl" data-testid="now-serving">
            {board.serving ? tokenLabel(board.serving.token_number) : "–"}
          </p>
          <p className="mt-3 text-sm text-primary-foreground/75">
            {board.serving
              ? board.serving.queue_status === "ready"
                ? "Ready at the counter"
                : "Being prepared"
              : "No orders in the queue right now"}
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-primary-foreground/10 p-4">
              <p className="text-xs text-primary-foreground/70">Orders pending</p>
              <p className="font-display text-3xl font-bold" data-testid="pending-count">{board.pending}</p>
            </div>
            <div className="rounded-2xl bg-primary-foreground/10 p-4">
              <p className="text-xs text-primary-foreground/70">Ready for pickup</p>
              <p className="font-display text-3xl font-bold">{board.ready.length}</p>
            </div>
          </div>
        </section>

        <div className="space-y-5">
          {myEntries.length > 0 && (
            <section className="rounded-2xl border-2 border-brand bg-brand-soft p-5">
              <h2 className="text-lg font-bold">Your {myEntries.length === 1 ? "token" : "tokens"}</h2>
              <ul className="mt-3 space-y-2">
                {myEntries.map((entry) => {
                  const position = queuePosition(queue, entry.order_id);
                  return (
                    <li key={entry.order_id}>
                      <Link
                        to="/tracking/$orderId"
                        params={{ orderId: entry.order_id }}
                        className="flex items-center justify-between gap-3 rounded-xl bg-card px-4 py-3 shadow-card"
                      >
                        <span className="font-display text-2xl font-extrabold text-primary">
                          {tokenLabel(entry.token_number)}
                        </span>
                        <span className="text-right text-sm text-muted-foreground">
                          {entry.queue_status === "ready"
                            ? "Ready for pickup"
                            : position
                              ? `${position.ahead} ahead · about ${position.minutes} min`
                              : ""}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <TokenGroup title="Ready for pickup" entries={board.ready} mine={mine} tone="ready" empty="Nothing waiting at the counter" />
          <TokenGroup title="Being prepared" entries={board.preparing} mine={mine} tone="preparing" empty="The kitchen is free" />
          <TokenGroup title="Up next" entries={board.waiting} mine={mine} tone="waiting" empty="No one is waiting" />
        </div>
      </div>
    </>
  );
}

function TokenGroup({
  title,
  entries,
  mine,
  tone,
  empty,
}: {
  title: string;
  entries: QueueEntry[];
  mine: Set<string>;
  tone: "ready" | "preparing" | "waiting";
  empty: string;
}) {
  const style = {
    ready: "bg-success text-success-foreground",
    preparing: "bg-brand text-brand-foreground",
    waiting: "bg-secondary text-secondary-foreground",
  }[tone];
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-card">
      <h2 className="flex items-center justify-between text-lg font-bold">
        {title}
        <span className="text-sm font-medium text-muted-foreground">{entries.length}</span>
      </h2>
      {entries.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {entries.map((e) => (
            <li
              key={e.order_id}
              className={cn(
                "rounded-xl px-3.5 py-2 font-display text-lg font-bold tabular-nums",
                style,
                mine.has(e.order_id) && "ring-3 ring-primary ring-offset-2 ring-offset-card",
              )}
            >
              {tokenLabel(e.token_number)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

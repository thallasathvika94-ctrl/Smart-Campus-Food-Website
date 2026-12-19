import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, PageHeader } from "@/components/page-header";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { dateTimeLabel, inr, timeLabel, tokenLabel } from "@/lib/format";
import { nextStatuses, queueBoard, type OrderStatus } from "@/lib/order-rules";
import { menuQuery, queueQuery, staffOrdersQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/staff")({
  validateSearch: (s: Record<string, unknown>): { tab?: "food" } =>
    s["tab"] === "food" ? { tab: "food" } : {},
  beforeLoad: ({ context }) => {
    if (context.me.role === "student") throw redirect({ to: "/menu" });
  },
  head: () => ({
    meta: [
      { title: "Kitchen | Smart Campus Food" },
      { name: "description", content: "Canteen staff screen: accept incoming orders, move them through the kitchen and call tokens." },
      { property: "og:title", content: "Kitchen | Smart Campus Food" },
      { property: "og:description", content: "Canteen staff screen: accept incoming orders, move them through the kitchen and call tokens." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(staffOrdersQuery),
      context.queryClient.ensureQueryData(queueQuery),
      context.queryClient.ensureQueryData(menuQuery),
    ]);
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: StaffPage,
});

const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  accepted: "Accept",
  rejected: "Reject",
  preparing: "Start preparing",
  ready: "Mark ready",
  completed: "Mark completed",
};

const COLUMNS: { status: OrderStatus; title: string; empty: string }[] = [
  { status: "placed", title: "New orders", empty: "No new orders" },
  { status: "accepted", title: "Accepted", empty: "Nothing waiting to start" },
  { status: "preparing", title: "Preparing", empty: "Nothing on the stove" },
  { status: "ready", title: "Ready for pickup", empty: "Counter is clear" },
];

function StaffPage() {
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: orders } = useSuspenseQuery(staffOrdersQuery);
  const { data: queue } = useSuspenseQuery(queueQuery);
  const board = queueBoard(queue);

  return (
    <>
      <PageHeader title="Kitchen" description="New orders appear here on their own." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Now serving" value={board.serving ? tokenLabel(board.serving.token_number) : "–"} highlight />
        <Tile label="New orders" value={String(orders.active.filter((o) => o.status === "placed").length)} />
        <Tile label="In the kitchen" value={String(board.pending)} />
        <Tile label="Ready for pickup" value={String(board.ready.length)} />
      </div>

      <Tabs
        value={tab ?? "orders"}
        onValueChange={(v) => void navigate({ search: v === "food" ? { tab: "food" } : {} })}
      >
        <TabsList>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="food">Food availability</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="mt-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((column) => {
              const list = orders.active.filter((o) => o.status === column.status);
              return (
                <section key={column.status} className="rounded-2xl bg-secondary/70 p-3" aria-label={column.title}>
                  <h2 className="flex items-center justify-between px-1 pb-3 text-sm font-bold">
                    {column.title}
                    <span className="rounded-full bg-card px-2 py-0.5 text-xs">{list.length}</span>
                  </h2>
                  <div className="space-y-3">
                    {list.length === 0 && (
                      <p className="rounded-xl border border-dashed bg-card/60 px-3 py-6 text-center text-sm text-muted-foreground">
                        {column.empty}
                      </p>
                    )}
                    {list.map((order) => (
                      <OrderCard key={order.id} order={order} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          <h2 className="mt-10 mb-3 text-lg font-bold">Recently closed</h2>
          {orders.closed.length === 0 ? (
            <EmptyState title="No closed orders yet" />
          ) : (
            <ul className="divide-y rounded-2xl border bg-card shadow-card">
              {orders.closed.map((order) => (
                <li key={order.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {order.queue ? tokenLabel(order.queue.token_number) : "–"} ·{" "}
                      {order.profiles?.name ?? "Student"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {dateTimeLabel(order.updated_at)} · {inr(order.total_amount)}
                    </p>
                  </div>
                  <StatusBadge status={order.status} />
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="food" className="mt-5">
          <AvailabilityList />
        </TabsContent>
      </Tabs>
    </>
  );
}

function Tile({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div
      className={
        highlight
          ? "bg-hero rounded-2xl p-4 text-primary-foreground shadow-card"
          : "rounded-2xl border bg-card p-4 shadow-card"
      }
    >
      <p className={highlight ? "text-xs text-primary-foreground/70" : "text-xs text-muted-foreground"}>{label}</p>
      <p className={highlight ? "font-display text-3xl font-extrabold text-brand" : "font-display text-3xl font-extrabold"}>
        {value}
      </p>
    </div>
  );
}

type StaffOrder = Awaited<ReturnType<NonNullable<typeof staffOrdersQuery.queryFn>>>["active"][number];

function OrderCard({ order }: { order: StaffOrder }) {
  const queryClient = useQueryClient();
  const move = useMutation({
    mutationFn: async (status: OrderStatus) => {
      const { error } = await supabase.rpc("update_order_status", {
        p_order_id: order.id,
        p_status: status,
      });
      if (error) throw new Error(error.message);
    },
    onError: (e) => toast.error(e.message),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      void queryClient.invalidateQueries({ queryKey: ["queue"] });
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
  });
  const token = order.queue ? tokenLabel(order.queue.token_number) : "–";

  return (
    <article className="rounded-xl border bg-card p-3.5 shadow-card" aria-label={`Order ${token}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-display text-2xl leading-none font-extrabold text-primary">{token}</p>
        <p className="text-right text-xs text-muted-foreground">
          {timeLabel(order.created_at)}
          <br />
          {order.pickup_time ? `Pickup ${timeLabel(order.pickup_time)}` : "Pickup ASAP"}
        </p>
      </div>
      <p className="mt-2 truncate text-sm font-semibold">{order.profiles?.name ?? "Student"}</p>
      <ul className="mt-2 space-y-0.5 text-sm">
        {order.order_items.map((item) => (
          <li key={item.id} className="flex gap-2">
            <span className="font-bold tabular-nums">{item.quantity}×</span>
            <span className="min-w-0 truncate">{item.item_name}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        {inr(order.total_amount)} · {order.payments?.payment_method === "upi" ? "UPI" : "Cash"} at counter
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {nextStatuses(order.status).map((status) => (
          <Button
            key={status}
            size="sm"
            variant={status === "rejected" ? "outline" : "brand"}
            className={status === "rejected" ? "text-destructive" : "flex-1"}
            disabled={move.isPending}
            onClick={() => move.mutate(status)}
          >
            {move.isPending && move.variables === status && <Loader2 className="animate-spin" />}
            {ACTION_LABEL[status]}
          </Button>
        ))}
      </div>
    </article>
  );
}

function AvailabilityList() {
  const { data } = useSuspenseQuery(menuQuery);
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: async (input: { id: string; available: boolean }) => {
      const { error } = await supabase.rpc("set_food_availability", {
        p_food_id: input.id,
        p_available: input.available,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, input) => toast.success(input.available ? "Back on the menu" : "Marked as sold out"),
    onError: (e) => toast.error(e.message),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ["menu"] }),
  });

  return (
    <ul className="divide-y rounded-2xl border bg-card shadow-card">
      {data.items.map((item) => (
        <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-semibold">{item.name}</p>
            <p className="text-xs text-muted-foreground">
              {inr(item.price)} · {item.available ? "Available" : "Sold out"}
            </p>
          </div>
          <Switch
            checked={item.available}
            disabled={toggle.isPending && toggle.variables?.id === item.id}
            onCheckedChange={(available) => toggle.mutate({ id: item.id, available })}
            aria-label={`${item.name} available`}
          />
        </li>
      ))}
    </ul>
  );
}

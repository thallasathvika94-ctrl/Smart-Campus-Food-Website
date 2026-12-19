import { keepPreviousData, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Download } from "lucide-react";

import { ChartCard, PopularChart, SalesChart, StatusChart, bucketLabel } from "@/components/admin-charts";
import { PageHeader } from "@/components/page-header";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dateTimeLabel, inr, tokenLabel } from "@/lib/format";
import {
  ORDERS_PAGE_SIZE,
  allOrdersQuery,
  popularItemsQuery,
  salesQuery,
  statusCountsQuery,
  type SalesPeriod,
} from "@/lib/queries";

const PERIODS: Record<SalesPeriod, { label: string; count: number; title: string }> = {
  day: { label: "Daily", count: 14, title: "Daily sales, last 14 days" },
  week: { label: "Weekly", count: 8, title: "Weekly sales, last 8 weeks" },
  month: { label: "Monthly", count: 6, title: "Monthly revenue, last 6 months" },
};

const toPeriod = (v: string | undefined): SalesPeriod => (v === "week" || v === "month" ? v : "day");

export const Route = createFileRoute("/_authenticated/admin/reports")({
  validateSearch: (s: Record<string, unknown>): { period?: string; page?: number } => {
    const period = s["period"];
    const page = Number(s["page"]);
    return {
      ...(typeof period === "string" ? { period } : {}),
      ...(Number.isInteger(page) && page > 0 ? { page } : {}),
    };
  },
  loaderDeps: ({ search }) => ({ period: search.period }),
  head: () => ({
    meta: [
      { title: "Sales reports | Smart Campus Food" },
      { name: "description", content: "Daily, weekly and monthly canteen sales, popular dishes and every order." },
      { property: "og:title", content: "Sales reports | Smart Campus Food" },
      { property: "og:description", content: "Daily, weekly and monthly canteen sales, popular dishes and every order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context, deps }) => {
    const period = toPeriod(deps.period);
    const q = context.queryClient;
    await Promise.all([
      q.ensureQueryData(salesQuery(period, PERIODS[period].count)),
      q.ensureQueryData(popularItemsQuery),
      q.ensureQueryData(statusCountsQuery),
    ]);
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: ReportsPage,
});

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ReportsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const period = toPeriod(search.period);
  const page = Math.max(0, (search.page ?? 1) - 1);
  const config = PERIODS[period];

  const { data: sales } = useSuspenseQuery(salesQuery(period, config.count));
  const { data: popular } = useSuspenseQuery(popularItemsQuery);
  const { data: statuses } = useSuspenseQuery(statusCountsQuery);
  const orders = useQuery({ ...allOrdersQuery(page), placeholderData: keepPreviousData });

  const revenue = sales.reduce((sum, r) => sum + r.revenue, 0);
  const count = sales.reduce((sum, r) => sum + r.orders, 0);
  const pages = Math.max(1, Math.ceil((orders.data?.total ?? 0) / ORDERS_PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Sales reports"
        description="Sales count orders that were completed and paid at the counter."
        actions={
          <Button
            variant="outline"
            onClick={() =>
              downloadCsv(`canteen-sales-${period}.csv`, [
                ["Period", "Completed orders", "Sales (INR)"],
                ...sales.map((r) => [bucketLabel(r.bucket, period), r.orders, r.revenue]),
                ["Total", count, revenue],
              ])
            }
          >
            <Download />
            Download report
          </Button>
        }
      />

      <Tabs
        value={period}
        onValueChange={(v) =>
          void navigate({ search: (prev) => ({ ...prev, period: v }), replace: true })
        }
      >
        <TabsList>
          {(Object.keys(PERIODS) as SalesPeriod[]).map((p) => (
            <TabsTrigger key={p} value={p}>
              {PERIODS[p].label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:max-w-md">
        <div className="rounded-2xl border bg-card p-4 shadow-card">
          <p className="text-xs text-muted-foreground">Sales in this period</p>
          <p className="font-display text-2xl font-extrabold">{inr(revenue)}</p>
        </div>
        <div className="rounded-2xl border bg-card p-4 shadow-card">
          <p className="text-xs text-muted-foreground">Completed orders</p>
          <p className="font-display text-2xl font-extrabold">{count}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <ChartCard title={config.title}>
            <SalesChart data={sales} period={period} />
          </ChartCard>
        </div>
        <ChartCard title="Most popular food">
          <PopularChart data={popular} />
        </ChartCard>
        <ChartCard title="Orders by status">
          <StatusChart data={statuses} />
        </ChartCard>
      </div>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-bold">All orders and payments</h2>
        <div className="overflow-x-auto rounded-2xl border bg-card shadow-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Token</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Placed</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.isPending && (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    Loading orders…
                  </TableCell>
                </TableRow>
              )}
              {orders.isError && (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-destructive">
                    The orders could not be loaded. Please try again.
                  </TableCell>
                </TableRow>
              )}
              {orders.data?.rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    No orders yet.
                  </TableCell>
                </TableRow>
              )}
              {orders.data?.rows.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-bold">
                    {order.queue ? tokenLabel(order.queue.token_number) : "–"}
                  </TableCell>
                  <TableCell>{order.profiles?.name ?? "–"}</TableCell>
                  <TableCell className="whitespace-nowrap">{dateTimeLabel(order.created_at)}</TableCell>
                  <TableCell className="max-w-64 truncate">
                    {order.order_items.map((i) => `${i.quantity} × ${i.item_name}`).join(", ")}
                  </TableCell>
                  <TableCell className="whitespace-nowrap capitalize">
                    {order.payments
                      ? `${order.payments.payment_method === "upi" ? "UPI" : "Cash"} · ${order.payments.payment_status}`
                      : "–"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{inr(order.total_amount)}</TableCell>
                  <TableCell>
                    <StatusBadge status={order.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 text-sm">
          <p className="text-muted-foreground">
            Page {page + 1} of {pages} · {orders.data?.total ?? 0} orders
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => void navigate({ search: (prev) => ({ ...prev, page: page }) })}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page + 1 >= pages}
              onClick={() => void navigate({ search: (prev) => ({ ...prev, page: page + 2 }) })}
            >
              Next
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { inr } from "@/lib/format";
import { STATUS_LABEL, type OrderStatus } from "@/lib/order-rules";
import type { SalesPeriod } from "@/lib/queries";

export function bucketLabel(bucket: string, period: SalesPeriod) {
  const d = new Date(`${bucket}T00:00:00`);
  if (period === "month") return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  const day = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return period === "week" ? `Wk of ${day}` : day;
}

const salesConfig = { revenue: { label: "Sales", color: "var(--chart-1)" } } satisfies ChartConfig;

export function SalesChart({
  data,
  period,
}: {
  data: { bucket: string; revenue: number; orders: number }[];
  period: SalesPeriod;
}) {
  const rows = data.map((d) => ({ ...d, label: bucketLabel(d.bucket, period) }));
  return (
    <ChartContainer config={salesConfig} className="h-64 w-full">
      <BarChart data={rows} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => `₹${v}`} />
        <ChartTooltip content={<ChartTooltipContent formatter={(value) => inr(Number(value))} />} />
        <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[8, 8, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

const popularConfig = { quantity: { label: "Sold", color: "var(--chart-2)" } } satisfies ChartConfig;

export function PopularChart({ data }: { data: { item_name: string; quantity: number }[] }) {
  if (data.length === 0) return <EmptyChart />;
  return (
    <ChartContainer config={popularConfig} className="h-64 w-full">
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid horizontal={false} />
        <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="item_name" width={110} tickLine={false} axisLine={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey="quantity" fill="var(--color-quantity)" radius={[0, 8, 8, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

const STATUS_COLOR: Record<OrderStatus, string> = {
  placed: "var(--chart-3)",
  accepted: "var(--chart-2)",
  preparing: "var(--chart-1)",
  ready: "var(--chart-4)",
  completed: "var(--chart-5)",
  rejected: "var(--destructive)",
  cancelled: "var(--muted-foreground)",
};

export function StatusChart({ data }: { data: { status: OrderStatus; total: number }[] }) {
  if (data.length === 0) return <EmptyChart />;
  const rows = data.map((d) => ({ ...d, name: STATUS_LABEL[d.status] }));
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[1fr_auto]">
      <ChartContainer config={{}} className="h-56 w-full">
        <PieChart>
          <ChartTooltip content={<ChartTooltipContent hideLabel />} />
          <Pie data={rows} dataKey="total" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>
            {rows.map((row) => (
              <Cell key={row.status} fill={STATUS_COLOR[row.status]} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
      <ul className="space-y-1.5 text-sm">
        {rows.map((row) => (
          <li key={row.status} className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: STATUS_COLOR[row.status] }} />
            <span className="text-muted-foreground">{row.name}</span>
            <span className="ml-auto pl-4 font-semibold tabular-nums">{row.total}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyChart() {
  return (
    <p className="flex h-40 items-center justify-center text-sm text-muted-foreground">
      Nothing to show yet. This fills in as orders come through.
    </p>
  );
}

export function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-card">
      <h2 className="mb-4 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

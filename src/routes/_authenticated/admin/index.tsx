import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, ChefHat, GraduationCap, Hourglass, IndianRupee, Receipt, UtensilsCrossed } from "lucide-react";

import { ChartCard, PopularChart, SalesChart, StatusChart } from "@/components/admin-charts";
import { PageHeader } from "@/components/page-header";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { inr } from "@/lib/format";
import { adminStatsQuery, popularItemsQuery, salesQuery, statusCountsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({
    meta: [
      { title: "Admin dashboard | Smart Campus Food" },
      { name: "description", content: "Canteen overview: orders, today's revenue, students, menu size and sales charts." },
      { property: "og:title", content: "Admin dashboard | Smart Campus Food" },
      { property: "og:description", content: "Canteen overview: orders, today's revenue, students, menu size and sales charts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    const q = context.queryClient;
    await Promise.all([
      q.ensureQueryData(adminStatsQuery),
      q.ensureQueryData(salesQuery("day", 7)),
      q.ensureQueryData(popularItemsQuery),
      q.ensureQueryData(statusCountsQuery),
    ]);
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: AdminDashboard,
});

function AdminDashboard() {
  const { data: stats } = useSuspenseQuery(adminStatsQuery);
  const { data: sales } = useSuspenseQuery(salesQuery("day", 7));
  const { data: popular } = useSuspenseQuery(popularItemsQuery);
  const { data: statuses } = useSuspenseQuery(statusCountsQuery);

  const cards = [
    { label: "Total orders", value: String(stats.total_orders), icon: Receipt },
    { label: "Today's revenue", value: inr(stats.todays_revenue), icon: IndianRupee },
    { label: "Total students", value: String(stats.total_students), icon: GraduationCap },
    { label: "Total staff", value: String(stats.total_staff), icon: ChefHat },
    { label: "Total food items", value: String(stats.total_food_items), icon: UtensilsCrossed },
    { label: "Pending orders", value: String(stats.pending_orders), icon: Hourglass },
    { label: "Completed orders", value: String(stats.completed_orders), icon: CheckCircle2 },
  ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="How the canteen is doing right now."
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/admin/food">Manage food</Link>
            </Button>
            <Button asChild variant="brand">
              <Link to="/admin/reports">Sales reports</Link>
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((card, i) => (
          <div
            key={card.label}
            className={
              i === 1
                ? "bg-hero rounded-2xl p-4 text-primary-foreground shadow-card"
                : "rounded-2xl border bg-card p-4 shadow-card"
            }
          >
            <card.icon className={i === 1 ? "size-5 text-brand" : "size-5 text-brand"} />
            <p className="mt-3 font-display text-2xl font-extrabold sm:text-3xl" data-testid={`stat-${card.label}`}>
              {card.value}
            </p>
            <p className={i === 1 ? "text-xs text-primary-foreground/70" : "text-xs text-muted-foreground"}>
              {card.label}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <ChartCard title="Sales, last 7 days">
          <SalesChart data={sales} period="day" />
        </ChartCard>
        <ChartCard title="Orders by status">
          <StatusChart data={statuses} />
        </ChartCard>
        <div className="lg:col-span-2">
          <ChartCard title="Most popular food">
            <PopularChart data={popular} />
          </ChartCard>
        </div>
      </div>
    </>
  );
}

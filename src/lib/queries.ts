import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

const check = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};

const ORDER_FIELDS =
  "id, user_id, total_amount, status, pickup_time, prep_minutes, created_at, updated_at, order_items(id, item_name, quantity, price), queue(token_number, queue_status), feedback(rating, comments), payments(payment_method, payment_status)" as const;

export const ACTIVE_STATUSES = ["placed", "accepted", "preparing", "ready"] as const;

export const menuQuery = queryOptions({
  queryKey: ["menu"],
  queryFn: async () => {
    const [cats, items] = await Promise.all([
      supabase
        .from("food_categories")
        .select("id, category_name, sort_order")
        .order("sort_order")
        .order("category_name"),
      supabase
        .from("food_items")
        .select("id, category_id, name, description, price, image, available, prep_minutes")
        .order("name"),
    ]);
    check(cats.error);
    check(items.error);
    return { categories: cats.data ?? [], items: items.data ?? [] };
  },
});

export const myOrdersQuery = (userId: string) =>
  queryOptions({
    queryKey: ["orders", "mine", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select(ORDER_FIELDS)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50);
      check(error);
      return data ?? [];
    },
  });

export const orderDetailQuery = (orderId: string) =>
  queryOptions({
    queryKey: ["orders", "detail", orderId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select(`${ORDER_FIELDS}, order_status_history(status, updated_at)`)
        .eq("id", orderId)
        .maybeSingle();
      check(error);
      if (!data) throw notFound();
      return data;
    },
  });

export const queueQuery = queryOptions({
  queryKey: ["queue"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("queue")
      .select("order_id, token_number, queue_status, prep_minutes, created_at")
      .in("queue_status", ["waiting", "preparing", "ready"])
      .order("created_at");
    check(error);
    return data ?? [];
  },
});

const STAFF_FIELDS = `${ORDER_FIELDS}, profiles(name, email)` as const;

export const staffOrdersQuery = queryOptions({
  queryKey: ["orders", "staff"],
  queryFn: async () => {
    const [active, closed] = await Promise.all([
      supabase.from("orders").select(STAFF_FIELDS).in("status", ACTIVE_STATUSES).order("created_at"),
      supabase
        .from("orders")
        .select(STAFF_FIELDS)
        .in("status", ["completed", "rejected", "cancelled"])
        .order("updated_at", { ascending: false })
        .limit(20),
    ]);
    check(active.error);
    check(closed.error);
    return { active: active.data ?? [], closed: closed.data ?? [] };
  },
});

export type DashboardStats = {
  total_orders: number;
  todays_revenue: number;
  total_students: number;
  total_staff: number;
  total_food_items: number;
  pending_orders: number;
  completed_orders: number;
};

export const adminStatsQuery = queryOptions({
  queryKey: ["admin", "stats"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_dashboard_stats");
    check(error);
    return data as unknown as DashboardStats;
  },
});

export type SalesPeriod = "day" | "week" | "month";

export const salesQuery = (period: SalesPeriod, count: number) =>
  queryOptions({
    queryKey: ["admin", "sales", period, count],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("sales_by_period", {
        p_period: period,
        p_count: count,
      });
      check(error);
      return (data ?? []).map((r) => ({
        bucket: r.bucket,
        revenue: Number(r.revenue),
        orders: Number(r.orders),
      }));
    },
  });

export const popularItemsQuery = queryOptions({
  queryKey: ["admin", "popular"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("popular_items", { p_limit: 8 });
    check(error);
    return (data ?? []).map((r) => ({
      item_name: r.item_name,
      quantity: Number(r.quantity),
      revenue: Number(r.revenue),
    }));
  },
});

export const statusCountsQuery = queryOptions({
  queryKey: ["admin", "status"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("order_status_counts");
    check(error);
    return (data ?? []).map((r) => ({ status: r.status, total: Number(r.total) }));
  },
});

export const ORDERS_PAGE_SIZE = 15;

export const allOrdersQuery = (page: number) =>
  queryOptions({
    queryKey: ["admin", "orders", page],
    queryFn: async () => {
      const from = page * ORDERS_PAGE_SIZE;
      const { data, error, count } = await supabase
        .from("orders")
        .select(STAFF_FIELDS, { count: "exact" })
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, from + ORDERS_PAGE_SIZE - 1);
      check(error);
      return { rows: data ?? [], total: count ?? 0 };
    },
  });

export const accountsQuery = (search: string) =>
  queryOptions({
    queryKey: ["admin", "accounts", search],
    queryFn: async () => {
      let q = supabase
        .from("profiles")
        .select("id, name, email, created_at")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(100);
      const term = search.trim().replace(/[%,()]/g, "");
      if (term) q = q.or(`name.ilike.%${term}%,email.ilike.%${term}%`);
      const { data, error } = await q;
      check(error);
      const people = data ?? [];
      const roles = people.length
        ? await supabase
            .from("user_roles")
            .select("user_id, role")
            .in(
              "user_id",
              people.map((p) => p.id),
            )
        : { data: [], error: null };
      check(roles.error);
      const byUser = new Map((roles.data ?? []).map((r) => [r.user_id, r.role]));
      return people.map((p) => ({ ...p, role: byUser.get(p.id) ?? ("student" as const) }));
    },
  });

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { tokenLabel } from "@/lib/format";
import { STATUS_LABEL, type OrderStatus } from "@/lib/order-rules";
import type { Me } from "@/lib/session";

type OrderRow = { id: string; user_id: string; status: OrderStatus };

const STUDENT_MESSAGE: Partial<Record<OrderStatus, string>> = {
  accepted: "The canteen accepted your order",
  preparing: "Your food is being prepared",
  ready: "Your order is ready for pickup",
  completed: "Order completed. Enjoy your meal!",
  rejected: "Sorry, the canteen could not take your order",
};

/**
 * Keeps orders and the queue up to date without a page refresh, and shows a
 * notification when an order changes. Mounted once, in the signed-in layout.
 */
export function useLiveUpdates(me: Me) {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const isStaff = me.role !== "student";

  useEffect(() => {
    let joinedBefore = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    // Many changes can arrive together (an order touches several rows): refresh once.
    const refresh = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = undefined;
        void queryClient.invalidateQueries({ queryKey: ["orders"] });
        void queryClient.invalidateQueries({ queryKey: ["queue"] });
        if (me.role === "admin") void queryClient.invalidateQueries({ queryKey: ["admin"] });
      }, 250);
    };

    const notifyOwner = async (row: OrderRow) => {
      const message = STUDENT_MESSAGE[row.status];
      if (!message) return;
      const { data } = await supabase
        .from("queue")
        .select("token_number")
        .eq("order_id", row.id)
        .maybeSingle();
      const description = data ? `Token ${tokenLabel(data.token_number)}` : STATUS_LABEL[row.status];
      if (row.status === "ready") toast.success(message, { description, duration: 10000 });
      else if (row.status === "rejected") toast.error(message, { description });
      else toast.info(message, { description });
    };

    const scope = isStaff ? {} : { filter: `user_id=eq.${me.id}` };
    const channel = supabase
      .channel(`live-${me.id}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders", ...scope },
        (payload) => {
          const row = payload.new as OrderRow;
          if (isStaff && row.user_id !== me.id) {
            toast.info("New order received", { description: "Open the kitchen screen to accept it." });
          }
          refresh();
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", ...scope },
        (payload) => {
          const row = payload.new as OrderRow;
          if (row.user_id === me.id) void notifyOwner(row);
          refresh();
        },
      )
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "queue" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "queue" }, refresh)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setConnected(true);
          // After a dropped connection, missed changes are not replayed: fetch the latest.
          if (joinedBefore) refresh();
          joinedBefore = true;
        } else {
          setConnected(false);
        }
      });

    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [queryClient, me.id, me.role, isStaff]);

  return connected;
}

// Rules for how an order moves through the canteen. The database enforces the same
// rules (update_order_status / cancel_order); these copies drive what the screens offer.

export type OrderStatus =
  | "placed"
  | "accepted"
  | "preparing"
  | "ready"
  | "completed"
  | "rejected"
  | "cancelled";

export const ORDER_STEPS: OrderStatus[] = ["placed", "accepted", "preparing", "ready", "completed"];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "Order placed",
  accepted: "Order accepted",
  preparing: "Preparing",
  ready: "Ready for pickup",
  completed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  placed: ["accepted", "rejected"],
  accepted: ["preparing", "rejected"],
  preparing: ["ready"],
  ready: ["completed"],
  completed: [],
  rejected: [],
  cancelled: [],
};

/** The steps canteen staff may move an order to next. */
export const nextStatuses = (status: OrderStatus): OrderStatus[] => NEXT[status];

/** Students may cancel only until the canteen accepts the order. */
export const canCancel = (status: OrderStatus) => status === "placed";

export const isActiveStatus = (status: OrderStatus) =>
  status === "placed" || status === "accepted" || status === "preparing" || status === "ready";

/** How far along an order is, 0-100. */
export const progressPercent = (status: OrderStatus) => {
  const i = ORDER_STEPS.indexOf(status);
  return i < 0 ? 0 : Math.round((i / (ORDER_STEPS.length - 1)) * 100);
};

export type QueueEntry = {
  order_id: string;
  token_number: number;
  queue_status: string;
  prep_minutes: number;
  created_at: string;
};

/** How many orders the kitchen works on at the same time. */
export const KITCHEN_LANES = 2;

const ACTIVE_QUEUE = new Set(["waiting", "preparing", "ready"]);

/** Only orders still being handled, oldest first. Completed and rejected orders never appear. */
export const activeQueue = (entries: QueueEntry[]) =>
  entries
    .filter((e) => ACTIVE_QUEUE.has(e.queue_status))
    .sort(
      (a, b) => a.created_at.localeCompare(b.created_at) || a.token_number - b.token_number,
    );

/** Orders ahead of this one and the estimated minutes until it is ready. */
export function queuePosition(entries: QueueEntry[], orderId: string) {
  const queue = activeQueue(entries);
  const index = queue.findIndex((e) => e.order_id === orderId);
  const mine = queue[index];
  if (!mine) return null;
  if (mine.queue_status === "ready") return { ahead: 0, minutes: 0 };
  const ahead = queue.slice(0, index).filter((e) => e.queue_status !== "ready");
  const waitForOthers = ahead.reduce((sum, e) => sum + e.prep_minutes, 0) / KITCHEN_LANES;
  return { ahead: ahead.length, minutes: Math.ceil(waitForOthers + mine.prep_minutes) };
}

/** The board shown on the live queue screen. */
export function queueBoard(entries: QueueEntry[]) {
  const queue = activeQueue(entries);
  const ready = queue.filter((e) => e.queue_status === "ready");
  const preparing = queue.filter((e) => e.queue_status === "preparing");
  const waiting = queue.filter((e) => e.queue_status === "waiting");
  const serving = ready[0] ?? preparing[0] ?? null;
  return { ready, preparing, waiting, serving, pending: preparing.length + waiting.length };
}

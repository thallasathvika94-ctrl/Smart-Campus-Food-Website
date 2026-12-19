import { describe, expect, it } from "vitest";

import {
  canCancel,
  nextStatuses,
  queueBoard,
  queuePosition,
  type QueueEntry,
} from "@/lib/order-rules";

const entry = (n: number, queue_status: string, prep_minutes = 10): QueueEntry => ({
  order_id: `o${n}`,
  token_number: n,
  queue_status,
  prep_minutes,
  created_at: `2026-01-01T10:0${n}:00Z`,
});

describe("order workflow", () => {
  it("moves placed -> accepted -> preparing -> ready -> completed", () => {
    expect(nextStatuses("placed")).toEqual(["accepted", "rejected"]);
    expect(nextStatuses("accepted")).toContain("preparing");
    expect(nextStatuses("preparing")).toEqual(["ready"]);
    expect(nextStatuses("ready")).toEqual(["completed"]);
    expect(nextStatuses("completed")).toEqual([]);
    expect(nextStatuses("rejected")).toEqual([]);
  });

  it("lets a student cancel only before the order is accepted", () => {
    expect(canCancel("placed")).toBe(true);
    expect(canCancel("accepted")).toBe(false);
    expect(canCancel("preparing")).toBe(false);
    expect(canCancel("ready")).toBe(false);
  });
});

describe("queue", () => {
  const entries = [
    entry(1, "done"),
    entry(2, "removed"),
    entry(3, "ready"),
    entry(4, "preparing", 12),
    entry(5, "waiting", 8),
    entry(6, "waiting", 6),
  ];

  it("keeps completed and rejected orders out of the active queue", () => {
    const board = queueBoard(entries);
    const tokens = [...board.ready, ...board.preparing, ...board.waiting].map((e) => e.token_number);
    expect(tokens).toEqual([3, 4, 5, 6]);
    expect(board.pending).toBe(3);
    expect(board.serving?.token_number).toBe(3);
  });

  it("counts the orders ahead and estimates the wait from preparation times", () => {
    // Ahead of token 6: tokens 4 (12 min) and 5 (8 min), two at a time, then its own 6 min.
    expect(queuePosition(entries, "o6")).toEqual({ ahead: 2, minutes: 16 });
    expect(queuePosition(entries, "o4")).toEqual({ ahead: 0, minutes: 12 });
    expect(queuePosition(entries, "o3")).toEqual({ ahead: 0, minutes: 0 });
    expect(queuePosition(entries, "o1")).toBeNull();
  });
});

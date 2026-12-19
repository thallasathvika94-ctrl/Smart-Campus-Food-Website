import { STATUS_LABEL, type OrderStatus } from "@/lib/order-rules";
import { cn } from "@/lib/utils";

const STYLE: Record<OrderStatus, string> = {
  placed: "bg-secondary text-secondary-foreground",
  accepted: "bg-primary/10 text-primary",
  preparing: "bg-brand-soft text-brand-foreground",
  ready: "bg-success text-success-foreground",
  completed: "bg-muted text-muted-foreground",
  rejected: "bg-destructive/10 text-destructive",
  cancelled: "bg-destructive/10 text-destructive",
};

export function StatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        STYLE[status],
        className,
      )}
    >
      {status === "preparing" && <span className="size-1.5 rounded-full bg-brand" />}
      {STATUS_LABEL[status]}
    </span>
  );
}

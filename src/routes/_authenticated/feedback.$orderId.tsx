import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState, PageHeader } from "@/components/page-header";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { tokenLabel } from "@/lib/format";
import { orderDetailQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/feedback/$orderId")({
  head: () => ({
    meta: [
      { title: "Rate your order | Smart Campus Food" },
      { name: "description", content: "Tell the canteen how your meal was with a star rating and a comment." },
      { property: "og:title", content: "Rate your order | Smart Campus Food" },
      { property: "og:description", content: "Tell the canteen how your meal was with a star rating and a comment." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(orderDetailQuery(params.orderId)),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: FeedbackPage,
});

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

function FeedbackPage() {
  const { orderId } = Route.useParams();
  const { me } = Route.useRouteContext();
  const { data: order } = useSuspenseQuery(orderDetailQuery(orderId));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [rating, setRating] = useState(0);
  const [comments, setComments] = useState("");

  const submit = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("feedback").insert({
        user_id: me.id,
        order_id: order.id,
        rating,
        comments: comments.trim().slice(0, 1000),
      });
      if (error) throw new Error("We couldn't save your rating. Please try again.");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      toast.success("Thanks for your feedback!");
      void navigate({ to: "/history" });
    },
    onError: (e) => toast.error(e.message),
  });

  const title = `Rate order ${order.queue ? tokenLabel(order.queue.token_number) : ""}`;
  const back = (
    <Button asChild variant="outline">
      <Link to="/history">Back to my orders</Link>
    </Button>
  );

  if (order.user_id !== me.id || order.status !== "completed") {
    return (
      <>
        <PageHeader title={title} />
        <EmptyState
          title="You can rate this once it's collected"
          description="Ratings open when your order is marked completed."
          action={back}
        />
      </>
    );
  }

  if (order.feedback) {
    return (
      <>
        <PageHeader title={title} />
        <EmptyState
          title={`You rated this ${order.feedback.rating}/5`}
          description={order.feedback.comments || "Thanks for letting the canteen know."}
          action={back}
        />
      </>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title={title}
        description={order.order_items.map((i) => `${i.quantity} × ${i.item_name}`).join(", ")}
      />
      <form
        className="space-y-6 rounded-2xl border bg-card p-6 shadow-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (rating < 1) return void toast.error("Tap a star to rate your order");
          submit.mutate();
        }}
      >
        <fieldset>
          <legend className="text-sm font-medium">How was it?</legend>
          <div className="mt-3 flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
                aria-pressed={rating === n}
                className="rounded-md p-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              >
                <Star
                  className={cn(
                    "size-9 transition-colors",
                    n <= rating ? "fill-brand text-brand" : "text-border hover:text-brand/60",
                  )}
                />
              </button>
            ))}
            <span className="ml-3 text-sm font-semibold text-muted-foreground">{WORDS[rating]}</span>
          </div>
        </fieldset>
        <div className="space-y-1.5">
          <Label htmlFor="comments">Anything to add? (optional)</Label>
          <Textarea
            id="comments"
            rows={4}
            maxLength={1000}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Taste, portion, waiting time…"
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" variant="brand" disabled={submit.isPending}>
            {submit.isPending && <Loader2 className="animate-spin" />}
            Send feedback
          </Button>
          <Button asChild variant="ghost">
            <Link to="/history">Not now</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}

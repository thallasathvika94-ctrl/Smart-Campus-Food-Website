import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">This page didn't load</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {error instanceof Error && error.message
          ? error.message
          : "Something went wrong. Please try again."}
      </p>
      <Button
        className="mt-6"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">We couldn't find that</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        It may have been removed, or it belongs to another account.
      </p>
      <Button asChild className="mt-6">
        <Link to="/menu">Back to the menu</Link>
      </Button>
    </div>
  );
}

export function PageLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center gap-3 text-muted-foreground" role="status">
      <Loader2 className="size-5 animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

import { homeForRole } from "@/lib/session";

// Admin-only screens. The data itself is protected separately, by the database's access rules.
export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: ({ context }) => {
    if (context.me.role !== "admin") throw redirect({ to: homeForRole(context.me.role) });
  },
  component: () => <Outlet />,
});

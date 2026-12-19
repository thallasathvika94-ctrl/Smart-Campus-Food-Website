import { useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { LogOut, ShoppingBag, Wifi, WifiOff } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { PageLoader } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { supabase } from "@/integrations/supabase/client";
import { cartCount, useCart } from "@/lib/cart";
import { homeForRole, sessionQuery, type AppRole, type Me } from "@/lib/session";

// Signed-in pages. The session lives in the browser, so this part is not server-rendered.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const me =
      (await context.queryClient.ensureQueryData(sessionQuery)) ??
      (await context.queryClient.fetchQuery({ ...sessionQuery, staleTime: 0 }));
    if (!me) throw redirect({ to: "/auth" });
    return { me };
  },
  pendingComponent: () => <PageLoader />,
  component: SignedInLayout,
});

type NavTo =
  | "/menu"
  | "/history"
  | "/queue"
  | "/staff"
  | "/admin"
  | "/admin/food"
  | "/admin/reports"
  | "/admin/users";

const NAV: Record<AppRole, { to: NavTo; label: string; exact?: boolean }[]> = {
  student: [
    { to: "/menu", label: "Menu" },
    { to: "/history", label: "My orders" },
    { to: "/queue", label: "Live queue" },
  ],
  staff: [
    { to: "/staff", label: "Kitchen" },
    { to: "/queue", label: "Live queue" },
    { to: "/menu", label: "Menu" },
  ],
  admin: [
    { to: "/admin", label: "Dashboard", exact: true },
    { to: "/admin/food", label: "Food" },
    { to: "/admin/reports", label: "Reports" },
    { to: "/admin/users", label: "Accounts" },
    { to: "/staff", label: "Kitchen" },
    { to: "/queue", label: "Live queue" },
  ],
};

const ROLE_NAME: Record<AppRole, string> = {
  student: "Student",
  staff: "Canteen staff",
  admin: "Admin",
};

function SignedInLayout() {
  const { me } = Route.useRouteContext();
  const connected = useLiveUpdates(me);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader me={me} connected={connected} />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}

function AppHeader({ me, connected }: { me: Me; connected: boolean }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const cart = useCart();
  const count = cartCount(cart);

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };

  const links = NAV[me.role].map((item) => (
    <Link
      key={item.to}
      to={item.to}
      activeOptions={{ exact: item.exact ?? false }}
      className="rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap text-primary-foreground/75 transition-colors hover:text-primary-foreground"
      activeProps={{ className: "bg-primary-foreground/15 text-primary-foreground" }}
    >
      {item.label}
    </Link>
  ));

  return (
    <header className="sticky top-0 z-40 bg-navy-deep text-primary-foreground shadow-pop">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link to={homeForRole(me.role)} aria-label="Smart Campus Food home" className="shrink-0">
          <BrandLogo light />
        </Link>
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Main">
          {links}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span
            className="hidden items-center gap-1.5 rounded-full bg-primary-foreground/10 px-2.5 py-1 text-xs font-medium sm:inline-flex"
            title={connected ? "Updates arrive instantly" : "Reconnecting to live updates"}
          >
            {connected ? <Wifi className="size-3.5 text-brand" /> : <WifiOff className="size-3.5" />}
            {connected ? "Live" : "Reconnecting…"}
          </span>
          <Button asChild variant="brand" size="sm" className="rounded-full">
            <Link to="/cart" aria-label={`Cart, ${count} items`}>
              <ShoppingBag />
              Cart
              {count > 0 && (
                <span className="rounded-full bg-navy-deep px-1.5 text-xs text-primary-foreground">
                  {count}
                </span>
              )}
            </Link>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="flex size-9 items-center justify-center rounded-full bg-primary-foreground/15 text-sm font-bold uppercase hover:bg-primary-foreground/25 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-hidden"
                aria-label="Account menu"
              >
                {me.name.slice(0, 1)}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <span className="block truncate">{me.name}</span>
                <span className="block truncate text-xs font-normal text-muted-foreground">
                  {me.email}
                </span>
                <span className="mt-1 inline-block rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
                  {ROLE_NAME[me.role]}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => void signOut()}>
                <LogOut />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <nav
        className="flex gap-1 overflow-x-auto border-t border-primary-foreground/10 px-3 py-2 lg:hidden"
        aria-label="Main"
      >
        {links}
      </nav>
    </header>
  );
}

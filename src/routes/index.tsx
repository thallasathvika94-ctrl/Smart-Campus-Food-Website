import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, BellRing, ChefHat, Clock, LayoutDashboard, Smartphone, Ticket } from "lucide-react";

import burger from "@/assets/burger.jpg.asset.json";
import chickenBiryani from "@/assets/chicken-biryani.jpg.asset.json";
import hero from "@/assets/hero.jpg.asset.json";
import dosa from "@/assets/masala-dosa.jpg.asset.json";
import samosa from "@/assets/samosa.jpg.asset.json";
import tea from "@/assets/tea.jpg.asset.json";
import pizza from "@/assets/pizza.jpg.asset.json";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { homeForRole, sessionQuery } from "@/lib/session";

const DESCRIPTION =
  "Pre-order from your college canteen, get a token automatically and watch your food go from accepted to ready, live.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Smart Campus Food | Order ahead, skip the canteen queue" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Smart Campus Food | Order ahead, skip the canteen queue" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const STEPS = [
  {
    icon: Smartphone,
    title: "Order from your phone",
    text: "Browse the menu, fill your cart and choose when you want to pick up.",
  },
  {
    icon: Ticket,
    title: "Get your token",
    text: "A queue token is yours the moment you order. No standing in line.",
  },
  {
    icon: BellRing,
    title: "Pick up when it's ready",
    text: "Watch your order move from accepted to ready and walk in at the right time.",
  },
];

const DISHES = [
  { name: "Chicken Biryani", image: chickenBiryani.url },
  { name: "Masala Dosa", image: dosa.url },
  { name: "Burger", image: burger.url },
  { name: "Pizza", image: pizza.url },
  { name: "Samosa", image: samosa.url },
  { name: "Tea", image: tea.url },
];

const ROLES = [
  {
    icon: Clock,
    title: "For students",
    text: "Order, pay at the counter, track your token and rate your meal.",
  },
  {
    icon: ChefHat,
    title: "For canteen staff",
    text: "See every incoming order, move it through the kitchen and call tokens.",
  },
  {
    icon: LayoutDashboard,
    title: "For admins",
    text: "Manage the menu and accounts, and follow sales day by day.",
  },
];

function Home() {
  const session = useQuery(sessionQuery);
  const me = session.data;

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-hero text-primary-foreground">
        <header className="mx-auto flex h-18 max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <BrandLogo light />
          <div className="flex min-h-9 items-center gap-2">
            {session.isPending ? null : me ? (
              <Button asChild variant="brand" className="rounded-full">
                <Link to={homeForRole(me.role)}>
                  Open the app <ArrowRight />
                </Link>
              </Button>
            ) : (
              <>
                <Button
                  asChild
                  variant="ghost"
                  className="rounded-full text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                >
                  <Link to="/auth">Sign in</Link>
                </Button>
                <Button asChild variant="brand" className="rounded-full">
                  <Link to="/auth" search={{ mode: "register" }}>
                    Register
                  </Link>
                </Button>
              </>
            )}
          </div>
        </header>

        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pt-14 lg:pb-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/10 px-3 py-1 text-sm font-medium">
              <span className="size-2 rounded-full bg-brand animate-pulse-ring" />
              Live order tracking for your campus canteen
            </p>
            <h1 className="mt-5 text-4xl leading-[1.05] font-extrabold sm:text-5xl lg:text-6xl">
              Skip the queue.
              <br />
              <span className="text-brand">Not the lunch.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-primary-foreground/80">
              Order canteen food before class ends, get a token automatically and collect it the
              minute it's ready.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="brand" size="lg" className="h-12 rounded-full px-7 text-base">
                <Link to="/menu">
                  Order now <ArrowRight />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-12 rounded-full border-primary-foreground/30 bg-transparent px-7 text-base text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              >
                <Link to="/queue">See the live queue</Link>
              </Button>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <img
              src={hero.url}
              alt="Canteen dishes: biryani, masala dosa, samosas, a burger and chai"
              width={1000}
              height={1250}
              fetchPriority="high"
              className="aspect-[4/5] w-full rounded-[2rem] object-cover shadow-pop ring-1 ring-primary-foreground/15"
            />
            <div className="absolute -bottom-5 -left-3 rounded-2xl bg-card p-4 text-card-foreground shadow-pop sm:-left-8">
              <p className="text-xs font-medium text-muted-foreground">Your token</p>
              <p className="font-display text-3xl font-extrabold text-primary">#042</p>
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-success px-2 py-0.5 text-xs font-semibold text-success-foreground">
                Ready for pickup
              </p>
            </div>
          </div>
        </section>
      </div>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-extrabold">How it works</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <div key={step.title} className="rounded-2xl border bg-card p-6 shadow-card">
              <div className="flex items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-primary">
                  <step.icon className="size-5" />
                </span>
                <span className="font-display text-4xl font-extrabold text-border">0{i + 1}</span>
              </div>
              <h3 className="mt-4 text-lg font-bold">{step.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-secondary/60">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-3xl font-extrabold">On the menu today</h2>
            <Link to="/menu" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
              See the full menu and prices
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            {DISHES.map((dish) => (
              <div key={dish.name} className="overflow-hidden rounded-2xl bg-card shadow-card">
                <img
                  src={dish.image}
                  alt={dish.name}
                  loading="lazy"
                  width={900}
                  height={675}
                  className="aspect-[4/3] w-full object-cover"
                />
                <p className="px-3 py-2.5 text-sm font-semibold">{dish.name}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-extrabold">One canteen, three views</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {ROLES.map((role) => (
            <div key={role.title} className="rounded-2xl bg-primary p-6 text-primary-foreground shadow-card">
              <role.icon className="size-6 text-brand" />
              <h3 className="mt-4 text-lg font-bold">{role.title}</h3>
              <p className="mt-1 text-sm text-primary-foreground/75">{role.text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-6">
          <BrandLogo />
          <p className="text-sm text-muted-foreground">Smart Campus Food Services</p>
        </div>
      </footer>
    </div>
  );
}

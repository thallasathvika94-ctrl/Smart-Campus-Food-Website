import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, MailCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { homeForRole, sessionQuery } from "@/lib/session";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: "register" } =>
    s["mode"] === "register" ? { mode: "register" } : {},
  head: () => ({
    meta: [
      { title: "Sign in or register | Smart Campus Food" },
      {
        name: "description",
        content: "Sign in or create your student account to order canteen food and track your token.",
      },
      { property: "og:title", content: "Sign in or register | Smart Campus Food" },
      {
        property: "og:description",
        content: "Sign in or create your student account to order canteen food and track your token.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80, "That name is too long"),
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z.string().min(8, "Use at least 8 characters").max(72),
});

function AuthPage() {
  const { mode } = Route.useSearch();
  const navigate = Route.useNavigate();
  const go = useNavigate();
  const queryClient = useQueryClient();
  const session = useQuery(sessionQuery);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  // Already signed in: go straight to the right home screen.
  const me = session.data;
  useEffect(() => {
    if (me) void go({ to: homeForRole(me.role), replace: true });
  }, [me, go]);

  const enter = async () => {
    const fresh = await queryClient.fetchQuery({ ...sessionQuery, staleTime: 0 });
    if (fresh) void go({ to: homeForRole(fresh.role), replace: true });
  };

  const signIn = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = signInSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return void toast.error(parsed.error.issues[0]?.message ?? "Check the form");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) {
      setBusy(false);
      const unconfirmed = /confirm/i.test(error.message);
      return void toast.error(
        unconfirmed
          ? "Please confirm your email first. Check your inbox for the link."
          : "That email and password don't match. Please try again.",
      );
    }
    await enter();
    setBusy(false);
  };

  const register = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = registerSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return void toast.error(parsed.error.issues[0]?.message ?? "Check the form");
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: { data: { name: parsed.data.name }, emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (error) return void toast.error(error.message);
    if (data.session) return void enter();
    setSentTo(parsed.data.email);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="bg-hero relative hidden flex-col justify-between p-12 text-primary-foreground lg:flex">
        <Link to="/">
          <BrandLogo light />
        </Link>
        <div>
          <p className="font-display text-4xl leading-tight font-extrabold">
            Order before the bell.
            <br />
            <span className="text-brand">Pick up when it's ready.</span>
          </p>
          <p className="mt-4 max-w-md text-primary-foreground/75">
            Your token, your place in the queue and your food's progress, live on your phone.
          </p>
        </div>
        <p className="text-sm text-primary-foreground/60">Smart Campus Food Services</p>
      </div>

      <div className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-8 inline-block lg:hidden">
            <BrandLogo />
          </Link>
          {sentTo ? (
            <div className="rounded-2xl border bg-card p-6 text-center shadow-card">
              <MailCheck className="mx-auto size-10 text-brand" />
              <h1 className="mt-3 text-2xl font-extrabold">Check your email</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                We sent a confirmation link to <strong className="text-foreground">{sentTo}</strong>.
                Open it, then come back here to sign in.
              </p>
              <Button
                className="mt-5 w-full"
                onClick={() => {
                  setSentTo(null);
                  void navigate({ search: {} });
                }}
              >
                Back to sign in
              </Button>
            </div>
          ) : (
            <Tabs
              value={mode === "register" ? "register" : "signin"}
              onValueChange={(v) => void navigate({ search: v === "register" ? { mode: "register" } : {} })}
            >
              <h1 className="text-3xl font-extrabold">
                {mode === "register" ? "Create your account" : "Welcome back"}
              </h1>
              <p className="mt-1 mb-5 text-sm text-muted-foreground">
                {mode === "register"
                  ? "Register as a student to start ordering."
                  : "Students, canteen staff and admins sign in here."}
              </p>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">Sign in</TabsTrigger>
                <TabsTrigger value="register">Register</TabsTrigger>
              </TabsList>

              <TabsContent value="signin">
                <form onSubmit={(e) => void signIn(e)} className="mt-4 space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <Label htmlFor="si-email">Email</Label>
                    <Input id="si-email" name="email" type="email" autoComplete="email" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="si-password">Password</Label>
                    <Input
                      id="si-password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                    />
                  </div>
                  <Button type="submit" variant="brand" size="lg" className="w-full" disabled={busy}>
                    {busy && <Loader2 className="animate-spin" />}
                    Sign in
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="register">
                <form onSubmit={(e) => void register(e)} className="mt-4 space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <Label htmlFor="rg-name">Full name</Label>
                    <Input id="rg-name" name="name" autoComplete="name" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rg-email">Email</Label>
                    <Input id="rg-email" name="email" type="email" autoComplete="email" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rg-password">Password</Label>
                    <Input
                      id="rg-password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      required
                    />
                    <p className="text-xs text-muted-foreground">At least 8 characters.</p>
                  </div>
                  <Button type="submit" variant="brand" size="lg" className="w-full" disabled={busy}>
                    {busy && <Loader2 className="animate-spin" />}
                    Create account
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </div>
  );
}

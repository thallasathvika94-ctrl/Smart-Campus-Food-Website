import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Search, Trash2, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { createAccount, deleteAccount } from "@/lib/accounts.functions";
import { accountsQuery } from "@/lib/queries";
import type { AppRole } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/admin/users")({
  validateSearch: (s: Record<string, unknown>): { q?: string } => {
    const q = s["q"];
    return typeof q === "string" && q ? { q: q.slice(0, 60) } : {};
  },
  head: () => ({
    meta: [
      { title: "Accounts | Smart Campus Food" },
      { name: "description", content: "Manage student, staff and admin accounts for the canteen." },
      { property: "og:title", content: "Accounts | Smart Campus Food" },
      { property: "og:description", content: "Manage student, staff and admin accounts for the canteen." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountsPage,
});

const ROLE_LABEL: Record<AppRole, string> = { student: "Student", staff: "Canteen staff", admin: "Admin" };
const ROLES = Object.keys(ROLE_LABEL) as AppRole[];

function AccountsPage() {
  const { q = "" } = Route.useSearch();
  const { me } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const accounts = useQuery(accountsQuery(q));
  const [creating, setCreating] = useState(false);
  const removeFn = useServerFn(deleteAccount);
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["admin"] });

  const setRole = useMutation({
    mutationFn: async (input: { userId: string; role: AppRole }) => {
      const { error } = await supabase.rpc("set_user_role", { p_user_id: input.userId, p_role: input.role });
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, input) => toast.success(`Role changed to ${ROLE_LABEL[input.role]}`),
    onError: (e) => toast.error(e.message),
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: async (userId: string) => {
      const result = await removeFn({ data: { userId } });
      if (!result.ok) throw new Error(result.error);
    },
    onSuccess: () => toast.success("Account removed"),
    onError: (e) => toast.error(e.message),
    onSettled: refresh,
  });

  return (
    <>
      <PageHeader
        title="Accounts"
        description="Students register themselves. Create accounts for canteen staff here."
        actions={
          <Button variant="brand" onClick={() => setCreating(true)}>
            <UserPlus />
            Create account
          </Button>
        }
      />

      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search accounts"
          placeholder="Search by name or email"
          className="bg-card pl-9"
          value={q}
          onChange={(e) =>
            void navigate({ search: e.target.value ? { q: e.target.value } : {}, replace: true })
          }
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-card shadow-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.isPending && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  Loading accounts…
                </TableCell>
              </TableRow>
            )}
            {accounts.isError && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-destructive">
                  The accounts could not be loaded. Please try again.
                </TableCell>
              </TableRow>
            )}
            {accounts.data?.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  No accounts match.
                </TableCell>
              </TableRow>
            )}
            {accounts.data?.map((person) => {
              const self = person.id === me.id;
              return (
                <TableRow key={person.id}>
                  <TableCell className="font-semibold">
                    {person.name} {self && <span className="text-xs font-normal text-muted-foreground">(you)</span>}
                  </TableCell>
                  <TableCell>{person.email}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {new Date(person.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </TableCell>
                  <TableCell>
                    <Select
                      value={person.role}
                      disabled={self || setRole.isPending}
                      onValueChange={(role) => setRole.mutate({ userId: person.id, role: role as AppRole })}
                    >
                      <SelectTrigger className="w-40" aria-label={`Role for ${person.name}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.map((role) => (
                          <SelectItem key={role} value={role}>
                            {ROLE_LABEL[role]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    {!self && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" className="text-destructive" aria-label={`Remove ${person.name}`}>
                            <Trash2 />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remove {person.name}?</AlertDialogTitle>
                            <AlertDialogDescription>
                              They will no longer be able to sign in, and their orders and feedback are
                              removed from the records too. This cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Keep account</AlertDialogCancel>
                            <AlertDialogAction onClick={() => remove.mutate(person.id)}>Remove</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {accounts.data?.length === 100 && (
        <p className="mt-2 text-sm text-muted-foreground">Showing the newest 100. Search to find someone else.</p>
      )}

      {creating && <CreateAccountDialog onClose={() => setCreating(false)} onCreated={refresh} />}
    </>
  );
}

function CreateAccountDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const createFn = useServerFn(createAccount);
  const [role, setRole] = useState<AppRole>("staff");

  const create = useMutation({
    mutationFn: async (input: { name: string; email: string; password: string }) => {
      const result = await createFn({ data: { ...input, role } });
      if (!result.ok) throw new Error(result.error);
    },
    onSuccess: () => {
      toast.success("Account created. Share the email and password with them.");
      onCreated();
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (name.length < 2) return void toast.error("Enter their full name");
    if (!/^\S+@\S+\.\S+$/.test(email)) return void toast.error("Enter a valid email address");
    if (password.length < 8) return void toast.error("Use a password of at least 8 characters");
    create.mutate({ name, email, password });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create account</DialogTitle>
          <DialogDescription>The account works straight away, with no email confirmation.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="acc-name">Full name</Label>
            <Input id="acc-name" name="name" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-email">Email</Label>
            <Input id="acc-email" name="email" type="email" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-password">Password</Label>
            <Input id="acc-password" name="password" type="text" autoComplete="off" required />
            <p className="text-xs text-muted-foreground">At least 8 characters. You'll need to pass it on to them.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-role">Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as AppRole)}>
              <SelectTrigger id="acc-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="brand" disabled={create.isPending}>
              {create.isPending && <Loader2 className="animate-spin" />}
              Create account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

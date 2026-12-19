import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const newAccount = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(72),
  role: z.enum(["student", "staff", "admin"]),
});

type Result = { ok: true } | { ok: false; error: string };

/** Admin creates a ready-to-use account (used for canteen staff, who don't self-register). */
export const createAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => newAccount.parse(d))
  .handler(async ({ data, context }): Promise<Result> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) return { ok: false, error: "Only admins can create accounts." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { name: data.name },
    });
    if (error || !created.user) {
      const taken = /already|registered|exists/i.test(error?.message ?? "");
      return {
        ok: false,
        error: taken ? "An account with that email already exists." : "The account could not be created.",
      };
    }
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: created.user.id, role: data.role }, { onConflict: "user_id" });
    if (roleError) {
      console.error("createAccount role", roleError.message);
      return { ok: false, error: "The account was created, but its role could not be set." };
    }
    return { ok: true };
  });

/** Admin removes an account together with its orders and feedback. */
export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<Result> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) return { ok: false, error: "Only admins can remove accounts." };
    if (data.userId === context.userId) return { ok: false, error: "You cannot remove your own account." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) {
      console.error("deleteAccount", error.message);
      return { ok: false, error: "The account could not be removed." };
    }
    return { ok: true };
  });

import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export type AppRole = "admin" | "staff" | "student";

export type Me = { id: string; email: string; name: string; role: AppRole };

export const homeForRole = (role: AppRole) =>
  role === "admin" ? "/admin" : role === "staff" ? "/staff" : "/menu";

/** The signed-in person with their name and role, or null when signed out. */
export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: async (): Promise<Me | null> => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;
    const [roleRes, profileRes] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle(),
      supabase.from("profiles").select("name").eq("id", user.id).maybeSingle(),
    ]);
    return {
      id: user.id,
      email: user.email ?? "",
      name: profileRes.data?.name || (user.email ?? "").split("@")[0] || "You",
      role: roleRes.data?.role ?? "student",
    };
  },
  staleTime: 60_000,
});

import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { supabaseAuth } from "@/lib/supabase/server";
import { db } from "@/lib/supabase/admin";
import type { PlatformUser } from "@/lib/types";

/**
 * The signed-in platform user, or null.
 * getUser() asks Supabase Auth every time, so a revoked session (Paksa logout / Nonaktifkan)
 * stops working immediately instead of when the access token expires.
 */
export const getCurrentUser = cache(async (): Promise<PlatformUser | null> => {
  const sb = await supabaseAuth();
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) return null;
  const { data: row } = await db()
    .from("platform_users")
    .select("*")
    .eq("auth_user_id", data.user.id)
    .maybeSingle<PlatformUser>();
  if (!row || row.status !== "active") return null;
  return row;
});

export async function requireUser(): Promise<PlatformUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<PlatformUser> {
  const user = await requireUser();
  if (!user.is_platform_admin) redirect("/?error=admin_only");
  return user;
}

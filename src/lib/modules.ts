import "server-only";
import { db } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { signServiceToken } from "@/lib/sso";
import { slaConfigured, slaDb, slaRoles } from "@/lib/sla";

export const PRODUCTIVITY_SLUG = "productivity-ro";

/** Reads Productivity RO's internal data route with a one-minute platform token. */
export async function productivityFetch(resource: string, query = new URLSearchParams()): Promise<Response> {
  const { data } = await db().from("apps").select("launch_url").eq("slug", PRODUCTIVITY_SLUG).maybeSingle();
  if (!data?.launch_url) throw new Error("productivity-ro belum terdaftar");
  const token = await signServiceToken(env.ssoPrivateJwk(), env.siteUrl(), "productivity-ro-api");
  const qs = query.toString();
  return fetch(`${new URL(data.launch_url).origin}/api/internal/v1/${resource}${qs ? `?${qs}` : ""}`, {
    headers: { authorization: `Bearer ${token}`, accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(15_000),
  });
}

export type ModuleRole = { code: string; name: string; description: string | null; is_system: boolean; users: number | null; menus: string[] | null };

/** Roles live in each module. Null when the module cannot be reached. */
export async function productivityRoles(): Promise<{ roles: ModuleRole[]; allMenus: string[] } | null> {
  try {
    const res = await productivityFetch("roles");
    if (!res.ok) return null;
    const body = (await res.json()) as { data: ModuleRole[]; meta: { all_menus: string[] } };
    return { roles: body.data, allMenus: body.meta.all_menus };
  } catch {
    return null;
  }
}

export async function slaModuleRoles(): Promise<ModuleRole[] | null> {
  if (!slaConfigured()) return null;
  try {
    const [roles, { data: users }] = await Promise.all([slaRoles(), slaDb().from("users").select("role_id").eq("is_active", true).is("deleted_at", null)]);
    return roles.map((r) => ({ code: r.code, name: r.name, description: null, is_system: r.is_system, users: (users ?? []).filter((u) => u.role_id === r.id).length, menus: null }));
  } catch {
    return null;
  }
}

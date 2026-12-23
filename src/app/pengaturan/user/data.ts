import "server-only";
import { db } from "@/lib/supabase/admin";
import { cleanSearch } from "@/lib/format";
import { slaConfigured, slaRoles, slaUserByEmail, type SlaRole, type SlaUser } from "@/lib/sla";
import { PRODUCTIVITY_SLUG, productivityRoles } from "@/lib/modules";
import type { App, OrsAccount, PlatformUser, UserStatus } from "@/lib/types";

export const PAGE_SIZE = 20;

export type ListParams = { q?: string; app?: string; status?: string; page?: string; u?: string; tautkan?: string; cari?: string; undang?: string; hapus?: string; ok?: string; err?: string };

export type UserRow = Pick<PlatformUser, "id" | "email" | "full_name" | "nik_last4" | "status" | "last_login_at" | "is_platform_admin"> & {
  access: string[];
  ors_user_id: string | null;
};

export async function listApps(): Promise<App[]> {
  const { data } = await db().from("apps").select("*").order("sort_order");
  return (data ?? []) as App[];
}

/** Apps with the roles their module has right now; the stored list is only used when the module cannot be reached. */
export async function withModuleRoles(apps: App[]): Promise<App[]> {
  if (!apps.some((a) => a.slug === PRODUCTIVITY_SLUG)) return apps;
  const live = await productivityRoles();
  if (!live) return apps;
  return apps.map((a) => (a.slug === PRODUCTIVITY_SLUG ? { ...a, scope_label: a.scope_label ? "Regional" : null, roles: live.roles.map((r) => ({ value: r.code, label: r.name })) } : a));
}

export async function listUsers(p: ListParams) {
  const admin = db();
  const page = Math.max(1, Number(p.page) || 1);
  const q = cleanSearch(p.q);

  let ids: string[] | null = null;
  if (p.app) {
    const { data } = await admin.from("user_app_access").select("user_id").eq("app_slug", p.app).eq("enabled", true);
    ids = (data ?? []).map((r) => r.user_id);
  }

  let query = admin
    .from("platform_users")
    .select("id,email,full_name,nik_last4,status,last_login_at,is_platform_admin,user_app_access!user_app_access_user_id_fkey(app_slug,enabled),ors_links!ors_links_user_id_fkey(ors_user_id)", { count: "exact" })
    .order("full_name")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) {
    const digits = q.replace(/\D/g, "");
    const parts = [`full_name.ilike.*${q}*`, `email.ilike.*${q}*`];
    if (digits.length === 4) parts.push(`nik_last4.eq.${digits}`);
    query = query.or(parts.join(","));
  }
  if (p.status && ["invited", "active", "inactive", "pending"].includes(p.status)) query = query.eq("status", p.status as UserStatus);
  if (ids) query = query.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);

  const { data, count, error } = await query;
  if (error) throw new Error(error.message);

  type Raw = Omit<UserRow, "access" | "ors_user_id"> & { user_app_access: { app_slug: string; enabled: boolean }[]; ors_links: { ors_user_id: string } | { ors_user_id: string }[] | null };
  const rows: UserRow[] = ((data ?? []) as unknown as Raw[]).map(({ user_app_access, ors_links, ...u }) => {
    const link = Array.isArray(ors_links) ? ors_links[0] : ors_links;
    return { ...u, access: user_app_access.filter((a) => a.enabled).map((a) => a.app_slug), ors_user_id: link?.ors_user_id ?? null };
  });
  return { rows, total: count ?? 0, page };
}

export async function statusCounts() {
  const admin = db();
  const c = async (s?: UserStatus) => {
    let q = admin.from("platform_users").select("id", { count: "exact", head: true });
    if (s) q = q.eq("status", s);
    return (await q).count ?? 0;
  };
  const [all, active, invited, inactive, pending] = await Promise.all([c(), c("active"), c("invited"), c("inactive"), c("pending")]);
  return { all, active, invited, inactive, pending };
}

export async function getUserDetail(id: string) {
  const admin = db();
  const { data: user } = await admin.from("platform_users").select("*").eq("id", id).maybeSingle<PlatformUser>();
  if (!user) return null;
  const [{ data: access }, { data: link }] = await Promise.all([
    admin.from("user_app_access").select("app_slug,enabled,role,scope").eq("user_id", id),
    admin.from("ors_links").select("ors_user_id, linked_at, ors_accounts(*)").eq("user_id", id).maybeSingle(),
  ]);
  const orsAccount = link ? ((Array.isArray(link.ors_accounts) ? link.ors_accounts[0] : link.ors_accounts) as OrsAccount | null) : null;
  return {
    user,
    access: new Map((access ?? []).map((a) => [a.app_slug, a.enabled] as const)),
    roles: new Map((access ?? []).map((a) => [a.app_slug, { role: (a.role as string | null) ?? null, scope: (a.scope as string | null) ?? null }] as const)),
    ors: link ? { ors_user_id: link.ors_user_id, linked_at: link.linked_at, account: orsAccount } : null,
  };
}

export type OrsCandidate = OrsAccount & { match: "email_nik" | "email" | "nik" | null; linkedTo: string | null };

export async function searchOrs(term: string, forUser: PlatformUser): Promise<OrsCandidate[]> {
  const admin = db();
  const q = cleanSearch(term);
  let query = admin.from("ors_accounts").select("*").eq("is_active", true).order("full_name").limit(12);
  if (q) query = query.or([`username.ilike.*${q}*`, `full_name.ilike.*${q}*`, `email.ilike.*${q}*`, `ors_user_id.ilike.*${q}*`].join(","));
  else query = query.or([`email.eq."${forUser.email.replace(/"/g, "")}"`, ...(forUser.nik_hash ? [`nik_hash.eq.${forUser.nik_hash}`] : [])].join(","));
  const { data } = await query;
  const accounts = (data ?? []) as OrsAccount[];
  if (!accounts.length) return [];

  const { data: links } = await admin
    .from("ors_links")
    .select("ors_user_id, platform_users!ors_links_user_id_fkey(id, full_name)")
    .in("ors_user_id", accounts.map((a) => a.ors_user_id));
  const linkedTo = new Map(
    (links ?? []).map((l) => {
      const pu = (Array.isArray(l.platform_users) ? l.platform_users[0] : l.platform_users) as { id: string; full_name: string } | null;
      return [l.ors_user_id, pu] as const;
    }),
  );

  return accounts
    .map((a) => {
      const byEmail = !!a.email && a.email.toLowerCase() === forUser.email.toLowerCase();
      const byNik = !!a.nik_hash && a.nik_hash === forUser.nik_hash;
      const owner = linkedTo.get(a.ors_user_id);
      return {
        ...a,
        match: byEmail && byNik ? "email_nik" : byEmail ? "email" : byNik ? "nik" : null,
        linkedTo: owner && owner.id !== forUser.id ? owner.full_name : null,
      } as OrsCandidate;
    })
    .sort((x, y) => Number(!!y.match) - Number(!!x.match));
}

/** Options for an app's scope dropdown (e.g. Productivity RO regionals). Empty when the app can't be reached. */
export async function fetchScopes(url: string | null | undefined): Promise<string[]> {
  if (!url) return [];
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000), headers: { accept: "application/json" } });
    if (!res.ok) return [];
    const body = (await res.json()) as unknown;
    return Array.isArray(body) ? body.filter((x): x is string => typeof x === "string").slice(0, 200) : [];
  } catch {
    return [];
  }
}

export type SlaInfo = { configured: boolean; roles: SlaRole[]; user: SlaUser | null; error: string | null };

/** SLA Network roles and this person's SLA user, for the drawer. */
export async function slaInfo(email: string | null): Promise<SlaInfo> {
  if (!slaConfigured()) return { configured: false, roles: [], user: null, error: null };
  try {
    const [roles, user] = await Promise.all([slaRoles(), email ? slaUserByEmail(email) : Promise.resolve(null)]);
    return { configured: true, roles, user, error: null };
  } catch (e) {
    return { configured: true, roles: [], user: null, error: e instanceof Error ? e.message : "Tidak bisa membaca database SLA." };
  }
}

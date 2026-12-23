import "server-only";
import { db } from "@/lib/supabase/admin";
import { slaConfigured, slaDb } from "@/lib/sla";
import { productivityFetch, productivityRoles, slaModuleRoles, PRODUCTIVITY_SLUG } from "@/lib/modules";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
type Result = { data: unknown; meta: Record<string, unknown> };

function paging(q: URLSearchParams) {
  const n = (k: string, d: number, max: number) => {
    const raw = q.get(k);
    if (raw === null) return d;
    const v = Number(raw);
    if (!Number.isInteger(v) || v < 1 || v > max) throw new ApiError(400, "invalid_parameter", `${k} harus angka 1–${max}.`);
    return v;
  };
  const page = n("page", 1, 100_000), per = n("per_page", 100, 500);
  return { page, per, from: (page - 1) * per, to: page * per - 1 };
}
const pageMeta = (p: { page: number; per: number }, total: number) => ({ page: p.page, per_page: p.per, total, pages: Math.max(1, Math.ceil(total / p.per)) });

/** Productivity RO answers with the same { data, meta } shape, so its reply is passed on as is. */
async function productivity(resource: string, q: URLSearchParams, allowed: string[]): Promise<Result> {
  const pass = new URLSearchParams();
  for (const k of allowed) { const v = q.get(k); if (v !== null) pass.set(k, v.slice(0, 40)); }
  let res: Response;
  try { res = await productivityFetch(resource, pass); } catch { throw new ApiError(502, "module_unavailable", "Productivity RO belum bisa dihubungi. Coba lagi."); }
  const body = (await res.json().catch(() => null)) as (Result & { error?: { code: string; message: string } }) | null;
  if (res.ok && body) return { data: body.data, meta: body.meta };
  // Input problems are the caller's to fix; anything else is on our side.
  if ((res.status === 400 || res.status === 404) && body?.error) throw new ApiError(res.status, body.error.code, body.error.message);
  console.error("productivity api", resource, res.status);
  throw new ApiError(502, "module_unavailable", "Productivity RO belum bisa dihubungi. Coba lagi.");
}

async function apps(): Promise<Result> {
  const { data, error } = await db().from("apps").select("slug,name,enabled,ready").order("sort_order");
  if (error) throw error;
  return { data, meta: { total: data.length } };
}

async function roles(): Promise<Result> {
  const [pr, sla] = await Promise.all([productivityRoles(), slaModuleRoles()]);
  const out = [
    ...(pr?.roles ?? []).map((r) => ({ module: PRODUCTIVITY_SLUG, code: r.code, name: r.name, users: r.users, menus: r.menus })),
    ...(sla ?? []).map((r) => ({ module: "sla-network", code: r.code, name: r.name, users: r.users, menus: null })),
  ];
  const missing = [...(pr ? [] : [PRODUCTIVITY_SLUG]), ...(sla ? [] : ["sla-network"])];
  return { data: out, meta: { total: out.length, ...(missing.length ? { unavailable_modules: missing } : {}) } };
}

async function users(q: URLSearchParams): Promise<Result> {
  const p = paging(q);
  const { data, count, error } = await db().from("platform_users")
    .select("id,full_name,email,status,is_platform_admin,last_login_at,user_app_access!user_app_access_user_id_fkey(app_slug,enabled,role,scope)", { count: "exact" })
    .order("full_name").order("id").range(p.from, p.to);
  // PostgREST answers 416 for a page past the end.
  if (error && error.code !== "PGRST103") throw error;
  type Raw = { id: string; full_name: string; email: string; status: string; is_platform_admin: boolean; last_login_at: string | null; user_app_access: { app_slug: string; enabled: boolean; role: string | null; scope: string | null }[] };
  const rows = ((data ?? []) as unknown as Raw[]).map((u) => ({
    id: u.id, name: u.full_name, email: u.email, status: u.status, is_platform_admin: u.is_platform_admin, last_login_at: u.last_login_at,
    access: u.user_app_access.filter((a) => a.enabled).map((a) => ({ module: a.app_slug, role: a.role, scope: a.scope })),
  }));
  return { data: rows, meta: pageMeta(p, count ?? 0) };
}

async function slas(q: URLSearchParams): Promise<Result> {
  const p = paging(q);
  const status = q.get("status");
  if (status !== null && !["active", "inactive", "replaced"].includes(status)) throw new ApiError(400, "invalid_parameter", "status harus active, inactive, atau replaced.");
  if (!slaConfigured()) throw new ApiError(502, "module_unavailable", "SLA Network belum terhubung.");
  let query = slaDb().from("slas")
    .select("sla_code,sla_number,job_title,service_type,status,approval_status,start_date,end_date,updated_at,client:clients(legal_name),entity:entities(code),sla_branches(client_branch:client_branches(name))", { count: "exact" })
    .order("sla_code").range(p.from, p.to);
  if (status) query = query.eq("status", status);
  const { data, count, error } = await query;
  if (error && error.code !== "PGRST103") {
    console.error("sla api", error.code, error.message);
    throw new ApiError(502, "module_unavailable", "SLA Network belum memberi izin baca ke Open API.");
  }
  type Raw = { client: { legal_name: string } | null; entity: { code: string } | null; sla_branches: { client_branch: { name: string } | null }[] } & Record<string, unknown>;
  const rows = ((data ?? []) as unknown as Raw[]).map(({ client, entity, sla_branches, ...s }) => ({
    ...s, client: client?.legal_name ?? null, entity: entity?.code ?? null, branches: sla_branches.flatMap((b) => (b.client_branch ? [b.client_branch.name] : [])),
  }));
  return { data: rows, meta: pageMeta(p, count ?? 0) };
}

export const HANDLERS: Record<string, (q: URLSearchParams) => Promise<Result>> = {
  "/apps": apps,
  "/roles": roles,
  "/users": users,
  "/slas": slas,
  "/periods": (q) => productivity("periods", q, []),
  "/productivity": (q) => productivity("productivity", q, ["month", "include_excluded"]),
  "/sales-orders": (q) => productivity("sales-orders", q, ["month", "include_excluded", "page", "per_page"]),
  "/fte": (q) => productivity("fte", q, ["month"]),
  "/attendance": (q) => productivity("attendance", q, ["month"]),
  "/recruiters": (q) => productivity("recruiters", q, ["status"]),
  "/task-catalog": (q) => productivity("task-catalog", q, []),
};

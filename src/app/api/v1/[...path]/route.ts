import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/supabase/admin";
import { ApiError, HANDLERS } from "@/lib/api/handlers";
import { hashApiKey, RATE_LIMIT_PER_MINUTE, readApiKey } from "@/lib/api/keys";
import { ENDPOINTS } from "@/lib/api/spec";

// Open API: read-only, one key per outside system. Keys are made in Pengaturan → Open API.
const HEAD = { "cache-control": "no-store" };
const fail = (status: number, code: string, message: string, headers: Record<string, string> = {}) => NextResponse.json({ error: { code, message } }, { status, headers: { ...HEAD, ...headers } });

export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const key = readApiKey(request.headers);
  if (!key) return fail(401, "invalid_api_key", "Kirim API key di header Authorization: Bearer <key>.", { "www-authenticate": "Bearer" });
  const { data, error } = await db().rpc("use_api_key", { p_hash: await hashApiKey(key) });
  if (error) { console.error("use_api_key", error.message); return fail(500, "server_error", "Terjadi kesalahan di server."); }
  const k = (data as { id: string; name: string; scopes: string[]; calls_this_minute: number }[] | null)?.[0];
  if (!k) return fail(401, "invalid_api_key", "API key salah, sudah dicabut, atau kedaluwarsa.", { "www-authenticate": "Bearer" });

  const limit = { "x-ratelimit-limit": String(RATE_LIMIT_PER_MINUTE), "x-ratelimit-remaining": String(Math.max(0, RATE_LIMIT_PER_MINUTE - k.calls_this_minute)) };
  if (k.calls_this_minute > RATE_LIMIT_PER_MINUTE) return fail(429, "rate_limited", `Maksimal ${RATE_LIMIT_PER_MINUTE} request per menit.`, { ...limit, "retry-after": String(60 - new Date().getUTCSeconds()) });

  const path = `/${(await params).path.join("/")}`;
  const ep = ENDPOINTS.find((e) => e.path === path);
  if (!ep) return fail(404, "not_found", "Endpoint tidak ada. Lihat /api/openapi.json.", limit);
  if (ep.scope && !k.scopes.includes(ep.scope)) return fail(403, "missing_scope", `API key ini belum punya scope ${ep.scope}.`, limit);
  if (path === "/me") return NextResponse.json({ data: { name: k.name, scopes: k.scopes, rate_limit_per_minute: RATE_LIMIT_PER_MINUTE }, meta: {} }, { headers: { ...HEAD, ...limit } });

  try {
    return NextResponse.json(await HANDLERS[path]!(request.nextUrl.searchParams), { headers: { ...HEAD, ...limit } });
  } catch (e) {
    if (e instanceof ApiError) return fail(e.status, e.code, e.message, limit);
    console.error("open api", path, e);
    return fail(500, "server_error", "Terjadi kesalahan di server.", limit);
  }
}

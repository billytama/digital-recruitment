import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { verifyLaunchToken } from "@/lib/sso";

// Called server-to-server by an app (SLA Network, Productivity RO) right after it receives the
// POSTed token. Succeeds once per token: a replayed or expired token gets 401.
// Body: { "token": "<jwt>", "app": "<own app slug>" }  →  200 { sub, email, name, ors_user_id?, app }
export async function POST(request: NextRequest) {
  let token: unknown;
  let app: unknown;
  try {
    ({ token, app } = await request.json());
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (typeof token !== "string" || token.length > 4096) return NextResponse.json({ error: "invalid_token" }, { status: 400 });
  // The app must say who it is, so a token meant for one app cannot be redeemed by another.
  if (typeof app !== "string" || !/^[a-z0-9-]+$/.test(app)) return NextResponse.json({ error: "app_required" }, { status: 400 });

  const key = env.ssoPrivateJwk(); // missing config is a 500, not an invalid token
  let claims;
  try {
    claims = await verifyLaunchToken(key, env.siteUrl(), token, app);
  } catch {
    return NextResponse.json({ error: "invalid_token" }, { status: 401 });
  }

  const { data, error } = await db().rpc("redeem_launch_token", { p_jti: claims.jti, p_app_slug: claims.aud });
  if (error) return NextResponse.json({ error: "server_error" }, { status: 500 });
  if (!data || (Array.isArray(data) && data.length === 0)) return NextResponse.json({ error: "token_used_or_expired" }, { status: 401 });

  const { data: user } = await db().from("platform_users").select("status").eq("id", claims.sub).maybeSingle();
  if (user?.status !== "active") return NextResponse.json({ error: "user_inactive" }, { status: 403 });

  // Role and scope live on the platform (Pengaturan → User); null = the app keeps its own value.
  const { data: access } = await db().from("user_app_access").select("enabled,role,scope").eq("user_id", claims.sub).eq("app_slug", claims.aud).maybeSingle();
  if (access && access.enabled === false) return NextResponse.json({ error: "no_access" }, { status: 403 });

  return NextResponse.json(
    { app: claims.aud, sub: claims.sub, email: claims.email, name: claims.name, ors_user_id: claims.ors_user_id ?? null, role: access?.role ?? null, scope: access?.scope ?? null },
    { headers: { "cache-control": "no-store" } },
  );
}

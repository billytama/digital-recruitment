import { NextResponse, type NextRequest } from "next/server";
import { supabaseAuth } from "@/lib/supabase/server";
import { db } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { decideLogin } from "@/lib/login-policy";
import { audit } from "@/lib/audit";
import type { PlatformUser } from "@/lib/types";

export async function GET(request: NextRequest) {
  const site = env.siteUrl();
  const fail = (reason: string) => NextResponse.redirect(`${site}/login?error=${reason}`);

  const code = request.nextUrl.searchParams.get("code");
  if (!code) return fail("oauth");
  const sb = await supabaseAuth();
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error || !data.user) return fail("oauth");

  const email = data.user.email?.toLowerCase();
  if (!email) {
    await sb.auth.signOut();
    return fail("no_email");
  }

  const admin = db();
  const { data: row } = await admin.from("platform_users").select("*").eq("email", email).maybeSingle<PlatformUser>();
  const decision = decideLogin({ email, authUserId: data.user.id, row: row ?? null, bootstrapAdmins: env.bootstrapAdmins() });

  if (decision.kind === "request") {
    // Not invited: keep the request so an Admin can approve it, but don't let them in yet.
    const name = (data.user.user_metadata?.full_name as string | undefined) ?? email.split("@")[0]!;
    const now = new Date().toISOString();
    const { data: created } = await admin
      .from("platform_users")
      .insert({ email, full_name: name, auth_user_id: data.user.id, status: "pending", requested_at: now, invited_at: now })
      .select("id")
      .maybeSingle();
    await sb.auth.signOut();
    await audit("access_requested", { actorEmail: email, targetUserId: created?.id ?? null, detail: { name } });
    return fail("pending");
  }

  if (decision.kind === "deny") {
    await sb.auth.signOut();
    await audit("login_denied", { actorEmail: email, targetUserId: row?.id ?? null, detail: { reason: decision.reason } });
    return fail(decision.reason);
  }

  const now = new Date().toISOString();
  const name = (data.user.user_metadata?.full_name as string | undefined) ?? email.split("@")[0];
  let userId: string;

  if (decision.kind === "bootstrap") {
    const { data: created, error: e1 } = await admin
      .from("platform_users")
      .insert({ email, full_name: name, auth_user_id: data.user.id, is_platform_admin: true, status: "active", activated_at: now, last_login_at: now })
      .select("id")
      .single();
    if (e1 || !created) return fail("oauth");
    userId = created.id;
    const { data: apps } = await admin.from("apps").select("slug");
    if (apps?.length) await admin.from("user_app_access").insert(apps.map((a) => ({ user_id: userId, app_slug: a.slug, enabled: true })));
  } else {
    const u = decision.existing;
    userId = u.id;
    await admin
      .from("platform_users")
      .update({ auth_user_id: data.user.id, status: "active", activated_at: u.activated_at ?? now, last_login_at: now })
      .eq("id", u.id);
  }

  await audit("login", { actor: { id: userId, email }, targetUserId: userId, detail: { first: decision.kind === "bootstrap" || !row?.activated_at } });
  return NextResponse.redirect(`${site}/`);
}

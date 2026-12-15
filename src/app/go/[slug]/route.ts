import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { signLaunchToken, LAUNCH_TOKEN_TTL_SECONDS } from "@/lib/sso";
import { audit } from "@/lib/audit";
import { launchPage } from "@/lib/launch-page";
import { SLA_SLUG, slaConfigured, slaLoginToken, slaUserByEmail } from "@/lib/sla";
import type { App } from "@/lib/types";

// Opens an app from the launcher. For launch_mode "token" the browser POSTs a one-time,
// 60-second token to the app (never in the URL, so it does not end up in logs or history).
export async function GET(_req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const site = env.siteUrl();
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(`${site}/login`);

  const admin = db();
  const [{ data: app }, { data: access }] = await Promise.all([
    admin.from("apps").select("*").eq("slug", slug).eq("enabled", true).maybeSingle<App>(),
    admin.from("user_app_access").select("enabled").eq("user_id", user.id).eq("app_slug", slug).maybeSingle(),
  ]);
  if (!app || !access?.enabled) return NextResponse.redirect(`${site}/?error=no_access`);
  if (app.ready === false) return NextResponse.redirect(`${site}/?error=not_ready`);

  // SLA Network has its own Supabase auth: hand it a one-time sign-in so no second Google login.
  // The token goes in the URL fragment, which browsers never send to a server or log.
  if (slug === SLA_SLUG && slaConfigured()) {
    const sla = await slaUserByEmail(user.email).catch(() => null);
    if (sla && !sla.is_active) return NextResponse.redirect(`${site}/?error=sla_inactive`);
    const r = await slaLoginToken(user.email).catch((e: Error) => ({ error: e.message }));
    if ("token" in r) {
      await audit("launch", { actor: user, targetUserId: user.id, detail: { app: slug, mode: "sla_sso" } });
      const dest = new URL("/sso", app.launch_url);
      dest.hash = new URLSearchParams({ token_hash: r.token }).toString();
      return new NextResponse(null, { status: 303, headers: { location: dest.toString(), "cache-control": "no-store", "referrer-policy": "no-referrer" } });
    }
    console.error("sla sso failed", r.error);
    // Fall back to the plain link: SLA then asks for Google as before.
  }

  if (app.launch_mode === "link") {
    await audit("launch", { actor: user, targetUserId: user.id, detail: { app: slug, mode: "link" } });
    return NextResponse.redirect(app.launch_url);
  }

  let orsUserId: string | undefined;
  if (app.separate_identity) {
    const { data: link } = await admin.from("ors_links").select("ors_user_id").eq("user_id", user.id).maybeSingle();
    if (!link) return NextResponse.redirect(`${site}/?error=ors_not_linked`);
    orsUserId = link.ors_user_id;
  }

  const jti = crypto.randomUUID();
  const { error } = await admin.from("launch_tokens").insert({
    jti,
    user_id: user.id,
    app_slug: slug,
    expires_at: new Date(Date.now() + LAUNCH_TOKEN_TTL_SECONDS * 1000).toISOString(),
  });
  if (error) return NextResponse.redirect(`${site}/?error=launch_failed`);

  const token = await signLaunchToken(env.ssoPrivateJwk(), site, {
    sub: user.id,
    aud: slug,
    jti,
    email: user.email,
    name: user.full_name,
    ors_user_id: orsUserId,
  });
  await audit("launch", { actor: user, targetUserId: user.id, detail: { app: slug, mode: "token" } });

  return new NextResponse(launchPage({ appName: app.name, action: app.launch_url, token }), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
      "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${LAUNCH_SCRIPT_HASH}'; form-action ${new URL(app.launch_url).origin}`,
    },
  });
}

// sha256 of the inline auto-submit script in launch-page.ts (checked by tests/launch-page.test.ts).
const LAUNCH_SCRIPT_HASH = "aUuWIsYvpGBgK6jwy9flwjPNcZecKRaEhLyvYcx0iL8=";

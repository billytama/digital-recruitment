import { NextResponse } from "next/server";
import { supabaseAuth } from "@/lib/supabase/server";
import { env } from "@/lib/env";

// Starts Google login (PKCE). The code verifier is stored in a cookie by @supabase/ssr.
export async function GET() {
  const sb = await supabaseAuth();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${env.siteUrl()}/auth/callback`,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) return NextResponse.redirect(`${env.siteUrl()}/login?error=oauth`);
  return NextResponse.redirect(data.url);
}

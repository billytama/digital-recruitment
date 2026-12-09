import { NextResponse } from "next/server";
import { supabaseAuth } from "@/lib/supabase/server";
import { env } from "@/lib/env";

export async function POST() {
  const sb = await supabaseAuth();
  await sb.auth.signOut();
  return NextResponse.redirect(`${env.siteUrl()}/login`, { status: 303 });
}

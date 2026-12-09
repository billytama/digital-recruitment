import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { publicJwks } from "@/lib/sso";

// Public key(s) apps can use to check launch tokens offline.
export function GET() {
  return NextResponse.json(publicJwks(env.ssoPrivateJwk()), { headers: { "cache-control": "public, max-age=300" } });
}

import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { openApi } from "@/lib/api/spec";

// Description of the API only, no data: open so Postman, Swagger, and other tools can import it by URL.
export function GET() {
  return NextResponse.json(openApi(env.siteUrl()), { headers: { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } });
}

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Kept as middleware.ts (Edge) on purpose: Next 16 renamed it to proxy.ts, but proxy runs on
// Node.js, which OpenNext's Cloudflare adapter only supports experimentally. Revisit when it is stable.
//
// Refreshes the Supabase session cookie on every page request and sends signed-out
// visitors to /login. Real authorization (invited? active? admin?) happens on the server
// pages and routes via src/lib/auth.ts.
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const isPublic = path === "/login" || path.startsWith("/auth/");
  if (!data.user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  // Skip static files, the public JWKS and the token-redeem API (called by other apps, not browsers).
  // /api/v1 checks its own API key; /api/openapi.json only describes the API.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.svg|\\.well-known|api/sso|api/v1/|api/openapi\\.json).*)"],
};

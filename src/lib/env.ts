// Server-side config. On Cloudflare (OpenNext + nodejs_compat) vars and secrets are on process.env.
function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

export const env = {
  siteUrl: () => (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL"),
  supabasePublishableKey: () => required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
  secretKey: () => required("SUPABASE_SECRET_KEY"),
  ssoPrivateJwk: () => required("SSO_PRIVATE_JWK"),
  slaSupabaseUrl: () => process.env.SLA_SUPABASE_URL ?? null,
  slaSecretKey: () => process.env.SLA_SUPABASE_SECRET_KEY ?? null,
  bootstrapAdmins: () =>
    (process.env.BOOTSTRAP_ADMIN_EMAILS ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
};

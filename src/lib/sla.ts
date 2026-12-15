import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

// SLA Network keeps its own database (users, roles, role matrix). Digital Recruitment only sets
// which role each person has and whether they are active; the role matrix stays in SLA.

export const SLA_SLUG = "sla-network";

export function slaConfigured() {
  return Boolean(env.slaSupabaseUrl() && env.slaSecretKey());
}

/** Service-role client for the SLA database. Bypasses RLS: only call after requireAdmin(). */
export function slaDb() {
  const url = env.slaSupabaseUrl(), key = env.slaSecretKey();
  if (!url || !key) throw new Error("SLA_SUPABASE_URL / SLA_SUPABASE_SECRET_KEY belum diisi");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export type SlaRole = { id: string; code: string; name: string; is_system: boolean };
export type SlaUser = { id: string; email: string; name: string; role_id: string; is_active: boolean; auth_user_id: string | null };

export async function slaRoles(): Promise<SlaRole[]> {
  if (!slaConfigured()) return [];
  const { data, error } = await slaDb().from("roles").select("id, code, name, is_system").order("is_system", { ascending: false }).order("name");
  if (error) throw new Error(`SLA: ${error.message}`);
  return (data ?? []) as SlaRole[];
}

export async function slaUserByEmail(email: string): Promise<SlaUser | null> {
  if (!slaConfigured()) return null;
  const { data } = await slaDb().from("users").select("id, email, name, role_id, is_active, auth_user_id").eq("email", email.toLowerCase()).is("deleted_at", null).maybeSingle();
  return (data as SlaUser | null) ?? null;
}

/** Creates or updates the person's SLA user. Returns an Indonesian error text, or null when saved. */
export async function setSlaUser(p: { email: string; name: string; roleId: string; active: boolean }): Promise<string | null> {
  const sla = slaDb();
  const email = p.email.toLowerCase();
  const { data: role } = await sla.from("roles").select("id").eq("id", p.roleId).maybeSingle();
  if (!role) return "Role SLA tidak ditemukan. Muat ulang halaman.";
  const existing = await slaUserByEmail(email);
  const { error } = existing
    ? await sla.from("users").update({ role_id: p.roleId, is_active: p.active, name: p.name }).eq("id", existing.id)
    : await sla.from("users").insert({ email, name: p.name, role_id: p.roleId, is_active: p.active });
  if (!error) return null;
  // keep_one_admin trigger in SLA
  if (/Admin aktif/i.test(error.message)) return "SLA harus punya minimal satu Admin aktif. Jadikan user lain Admin SLA dulu.";
  if (error.code === "23505") return "Email ini sudah dipakai user SLA lain.";
  return `Gagal menyimpan ke SLA: ${error.message}`;
}

export async function deactivateSlaUser(email: string): Promise<string | null> {
  if (!slaConfigured()) return null;
  const existing = await slaUserByEmail(email);
  if (!existing || !existing.is_active) return null;
  const { error } = await slaDb().from("users").update({ is_active: false }).eq("id", existing.id);
  if (error) return /Admin aktif/i.test(error.message) ? "Ini Admin aktif terakhir di SLA, jadi tidak bisa dinonaktifkan di SLA." : `SLA: ${error.message}`;
  return null;
}

/**
 * One-time sign-in for SLA from the launcher, so a person signed in to Digital Recruitment
 * does not have to pick a Google account again. Returns the hashed token of a magic link made
 * with the SLA service key (the email is never sent). SLA redeems it with verifyOtp.
 * The SLA auth account is created (email confirmed) if the person never signed in to SLA.
 */
export async function slaLoginToken(email: string): Promise<{ token: string } | { error: string }> {
  const auth = slaDb().auth.admin;
  const e = email.toLowerCase();
  const make = () => auth.generateLink({ type: "magiclink", email: e });
  let { data, error } = await make();
  if (error) {
    const { error: ce } = await auth.createUser({ email: e, email_confirm: true });
    if (ce && !/already|registered|exists/i.test(ce.message)) return { error: ce.message };
    ({ data, error } = await make());
  }
  const token = data?.properties?.hashed_token;
  if (error || !token) return { error: error?.message ?? "no token" };
  return { token };
}

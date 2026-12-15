"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";
import { hashNik, isValidNik, nikLast4 } from "@/lib/nik";
import type { PlatformUser } from "@/lib/types";
import { SLA_SLUG, deactivateSlaUser, setSlaUser, slaConfigured, slaDb, slaUserByEmail } from "@/lib/sla";

const BASE = "/pengaturan/user";

function back(params: Record<string, string | undefined>): never {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString();
  revalidatePath(BASE);
  redirect(qs ? `${BASE}?${qs}` : BASE);
}

const uuid = z.string().uuid();
const email = z.string().trim().toLowerCase().email("Email tidak valid").max(254);
const name = z.string().trim().min(2, "Nama minimal 2 huruf").max(120);
const nikField = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || isValidNik(v), "NIK harus 16 digit");

async function loadUser(id: string) {
  const { data } = await db().from("platform_users").select("*").eq("id", id).maybeSingle<PlatformUser>();
  return data;
}

// ---------------------------------------------------------------------------- invite

export async function inviteUser(form: FormData) {
  const me = await requireAdmin();
  const parsed = z
    .object({ full_name: name, email, nik: nikField, apps: z.array(z.string()) })
    .safeParse({ full_name: form.get("full_name"), email: form.get("email"), nik: form.get("nik") || undefined, apps: form.getAll("apps") });
  if (!parsed.success) back({ undang: "1", err: parsed.error.issues[0]!.message });
  const v = parsed.data;

  const admin = db();
  const nik = v.nik ? { nik_hash: await hashNik(v.nik), nik_last4: nikLast4(v.nik) } : {};
  const { data: created, error } = await admin
    .from("platform_users")
    .insert({ email: v.email, full_name: v.full_name, ...nik, invited_by: me.id, status: "invited" })
    .select("id")
    .single();
  if (error || !created) {
    const dup = error?.code === "23505";
    back({ undang: "1", err: dup ? "Email atau NIK ini sudah terdaftar." : "Gagal menyimpan. Coba lagi." });
  }

  const { data: apps } = await admin.from("apps").select("slug,separate_identity");
  const allowed = new Set((apps ?? []).filter((a) => !a.separate_identity).map((a) => a.slug));
  const chosen = v.apps.filter((s) => allowed.has(s));
  if (chosen.length) await admin.from("user_app_access").insert(chosen.map((s) => ({ user_id: created.id, app_slug: s, enabled: true, updated_by: me.id })));

  await audit("user_invited", { actor: me, targetUserId: created.id, detail: { email: v.email, apps: chosen } });
  back({ u: created.id, ok: `Undangan untuk ${v.email} tersimpan. Minta dia masuk dengan Google di halaman login.` });
}

// ---------------------------------------------------------------------------- identity

export async function updateIdentity(form: FormData) {
  const me = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const parsed = z
    .object({ full_name: name, email: email.optional(), nik: nikField, is_admin: z.boolean() })
    .safeParse({ full_name: form.get("full_name"), email: form.get("email") || undefined, nik: form.get("nik") || undefined, is_admin: form.get("is_admin") === "on" });
  if (!parsed.success) back({ u: id, err: parsed.error.issues[0]!.message });
  const v = parsed.data;
  const user = await loadUser(id);
  if (!user) back({ err: "User tidak ditemukan." });

  if (user.id === me.id && !v.is_admin) back({ u: id, err: "Kamu tidak bisa mencabut status Admin dirimu sendiri." });

  const patch: Record<string, unknown> = { full_name: v.full_name, is_platform_admin: v.is_admin };
  // Email is the Google login, so it can change only before the user has logged in.
  if (v.email && v.email !== user.email) {
    if (user.auth_user_id) back({ u: id, err: "Email tidak bisa diganti setelah user pernah login." });
    patch.email = v.email;
  }
  if (v.nik) Object.assign(patch, { nik_hash: await hashNik(v.nik), nik_last4: nikLast4(v.nik) });

  const { error } = await db().from("platform_users").update(patch).eq("id", id);
  if (error) back({ u: id, err: error.code === "23505" ? "Email atau NIK ini sudah dipakai user lain." : "Gagal menyimpan." });

  const changed = Object.keys(patch).filter((k) => k !== "nik_hash" && (patch as Record<string, unknown>)[k] !== (user as unknown as Record<string, unknown>)[k]);
  await audit("user_updated", { actor: me, targetUserId: id, detail: { fields: changed.map((k) => (k === "nik_last4" ? "nik" : k)) } });
  back({ u: id, ok: "Identitas tersimpan." });
}

// ---------------------------------------------------------------------------- app access

export async function setAccess(form: FormData) {
  const me = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const app = z.string().regex(/^[a-z0-9-]+$/).parse(form.get("app"));
  const enabled = form.get("enabled") === "1";
  const { error } = await db()
    .from("user_app_access")
    .upsert({ user_id: id, app_slug: app, enabled, updated_by: me.id }, { onConflict: "user_id,app_slug" });
  if (error) back({ u: id, err: "Gagal mengubah akses." });
  let note: string | undefined;
  if (app === SLA_SLUG && slaConfigured()) {
    const user = await loadUser(id);
    if (user && !enabled) note = (await deactivateSlaUser(user.email)) ?? "Akses SLA Network dimatikan; user SLA-nya dinonaktifkan.";
    if (user && enabled) {
      const sla = await slaUserByEmail(user.email);
      if (sla && !sla.is_active) {
        const { error: e2 } = await slaDb().from("users").update({ is_active: true }).eq("id", sla.id);
        note = e2 ? `SLA: ${e2.message}` : "Akses SLA Network aktif lagi dengan role sebelumnya.";
      } else if (!sla) note = "Pilih role SLA di bawah supaya user ini bisa masuk ke SLA Network.";
    }
  }
  await audit("access_changed", { actor: me, targetUserId: id, detail: { app, enabled } });
  back({ u: id, ok: note });
}

// ---------------------------------------------------------------------------- ORS link

export async function linkOrs(form: FormData) {
  const me = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const orsId = z.string().trim().min(1).max(64).safeParse(form.get("ors_user_id"));
  if (!orsId.success) back({ u: id, tautkan: "1", err: "Pilih satu akun ORS." });

  const admin = db();
  const { data: taken } = await admin.from("ors_links").select("user_id").eq("ors_user_id", orsId.data).maybeSingle();
  if (taken && taken.user_id !== id) back({ u: id, tautkan: "1", err: "Akun ORS itu sudah tertaut ke user lain." });

  const { data: prev } = await admin.from("ors_links").select("ors_user_id").eq("user_id", id).maybeSingle();
  const { error } = await admin
    .from("ors_links")
    .upsert({ user_id: id, ors_user_id: orsId.data, linked_by: me.id, linked_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) back({ u: id, tautkan: "1", err: "Gagal menautkan. Coba lagi." });

  await audit("ors_linked", { actor: me, targetUserId: id, detail: { ors_user_id: orsId.data, previous: prev?.ors_user_id ?? null } });
  back({ u: id, ok: `Tertaut ke akun ORS ${orsId.data}.` });
}

export async function unlinkOrs(form: FormData) {
  const me = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const { data: prev } = await db().from("ors_links").delete().eq("user_id", id).select("ors_user_id").maybeSingle();
  await audit("ors_unlinked", { actor: me, targetUserId: id, detail: { ors_user_id: prev?.ors_user_id ?? null } });
  back({ u: id, ok: "Tautan ORS dilepas. Akun di ORS tidak berubah." });
}

// ---------------------------------------------------------------------------- security

async function revoke(user: PlatformUser) {
  if (user.auth_user_id) await db().rpc("revoke_user_sessions", { p_auth_user_id: user.auth_user_id });
}

export async function forceLogout(form: FormData) {
  const me = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const user = await loadUser(id);
  if (!user) back({ err: "User tidak ditemukan." });
  await revoke(user);
  await audit("sessions_revoked", { actor: me, targetUserId: id });
  back({ u: id, ok: user.id === me.id ? "Semua sesimu diakhiri." : `${user.full_name} harus login ulang.` });
}

export async function setActive(form: FormData) {
  const me = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const active = form.get("active") === "1";
  const user = await loadUser(id);
  if (!user) back({ err: "User tidak ditemukan." });
  if (user.id === me.id && !active) back({ u: id, err: "Kamu tidak bisa menonaktifkan dirimu sendiri." });

  const now = new Date().toISOString();
  const patch = active
    ? { status: user.auth_user_id ? "active" : "invited", deactivated_at: null }
    : { status: "inactive", deactivated_at: now };
  await db().from("platform_users").update(patch).eq("id", id);
  if (!active) {
    await revoke(user);
    await deactivateSlaUser(user.email);
  }
  await audit(active ? "user_reactivated" : "user_deactivated", { actor: me, targetUserId: id });
  back({ u: id, ok: active ? "User aktif lagi." : "User dinonaktifkan. Tautan ORS tetap disimpan." });
}

// ---------------------------------------------------------------------------- delete

export async function deleteUser(form: FormData) {
  const me = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const user = await loadUser(id);
  if (!user) back({ err: "User tidak ditemukan." });
  if (user.id === me.id) back({ err: "Kamu tidak bisa menghapus akunmu sendiri." });

  const typed = String(form.get("confirm_email") ?? "").trim().toLowerCase();
  if (typed !== user.email.toLowerCase()) back({ hapus: id, err: "Email yang diketik tidak sama. User tidak dihapus." });

  const admin = db();
  if (user.is_platform_admin) {
    const { count } = await admin
      .from("platform_users")
      .select("id", { count: "exact", head: true })
      .eq("is_platform_admin", true)
      .eq("status", "active")
      .neq("id", id);
    if (!count) back({ hapus: id, err: "Ini Admin aktif terakhir. Jadikan user lain Admin dulu." });
  }

  // SLA keeps its own history of who changed what, so the SLA user is deactivated, not deleted.
  await deactivateSlaUser(user.email);

  // Log first: once the row is gone the log keeps only these details (target_user_id becomes null).
  await audit("user_deleted", { actor: me, targetUserId: id, detail: { email: user.email, full_name: user.full_name } });

  // Access, ORS link and launch tokens go with the row (on delete cascade).
  const { error } = await admin.from("platform_users").delete().eq("id", id);
  if (error) back({ hapus: id, err: "Gagal menghapus. Coba lagi." });

  // Remove the Supabase login too, which also ends every session of this person.
  if (user.auth_user_id) {
    const { error: authError } = await admin.auth.admin.deleteUser(user.auth_user_id);
    if (authError) console.error("auth user delete failed", user.auth_user_id, authError.message);
  }

  back({ ok: `${user.full_name} (${user.email}) dihapus.` });
}

// ---------------------------------------------------------------------------- access requests & app roles

async function appRoles() {
  const { data } = await db().from("apps").select("slug,separate_identity,roles");
  return new Map((data ?? []).map((a) => [a.slug as string, { separate: Boolean(a.separate_identity), roles: ((a.roles as { value: string }[] | null) ?? []).map((r) => r.value) }]));
}

/** Approves a pending Google sign-in: picks the apps (and roles) the person gets, then lets them in. */
export async function approveUser(form: FormData) {
  const me = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const user = await loadUser(id);
  if (!user || user.status !== "pending") back({ u: id, err: "Permintaan ini sudah diproses." });
  const apps = await appRoles();
  const chosen = form.getAll("apps").map(String).filter((s) => apps.has(s) && !apps.get(s)!.separate);
  const rows = chosen.map((s) => {
    const role = String(form.get(`role_${s}`) ?? "");
    const scope = String(form.get(`scope_${s}`) ?? "").trim();
    return { user_id: id, app_slug: s, enabled: true, updated_by: me.id, role: apps.get(s)!.roles.includes(role) ? role : null, scope: scope || null };
  });
  const admin = db();
  if (rows.length) {
    const { error } = await admin.from("user_app_access").upsert(rows, { onConflict: "user_id,app_slug" });
    if (error) back({ u: id, err: "Gagal menyimpan akses." });
  }
  let slaNote = "";
  if (chosen.includes(SLA_SLUG)) {
    const roleId = String(form.get(`slarole_${SLA_SLUG}`) ?? "");
    if (!slaConfigured()) slaNote = " Role SLA belum tersimpan karena koneksi ke SLA belum diatur.";
    else if (roleId) {
      const err = await setSlaUser({ email: user.email, name: user.full_name, roleId, active: true });
      if (err) slaNote = ` SLA: ${err}`;
    } else slaNote = " Pilih role SLA di drawer supaya bisa masuk SLA Network.";
  }
  const now = new Date().toISOString();
  await admin.from("platform_users").update({ status: "active", activated_at: now, invited_by: me.id }).eq("id", id);
  await audit("access_approved", { actor: me, targetUserId: id, detail: { apps: rows.map((r) => ({ app: r.app_slug, role: r.role, scope: r.scope })) } });
  back({ u: id, ok: `${user.full_name} disetujui. Dia bisa masuk dengan Google sekarang.${slaNote}` });
}

export async function rejectUser(form: FormData) {
  const me = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const user = await loadUser(id);
  if (!user || user.status !== "pending") back({ u: id, err: "Permintaan ini sudah diproses." });
  await db().from("platform_users").update({ status: "inactive", deactivated_at: new Date().toISOString() }).eq("id", id);
  await audit("access_rejected", { actor: me, targetUserId: id, detail: { email: user.email } });
  back({ ok: `Permintaan ${user.email} ditolak. Statusnya Nonaktif; bisa diaktifkan lagi kapan saja.` });
}

/** Role (and scope, e.g. a regional) of a user inside one app. The app reads it at every launch. */
export async function setAppRole(form: FormData) {
  const me = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const app = z.string().regex(/^[a-z0-9-]+$/).parse(form.get("app"));
  const apps = await appRoles();
  const def = apps.get(app);
  if (!def || !def.roles.length) back({ u: id, err: "Aplikasi ini mengatur perannya sendiri." });
  const role = String(form.get("role") ?? "");
  if (!def.roles.includes(role)) back({ u: id, err: "Pilih peran." });
  const scope = String(form.get("scope") ?? "").trim().slice(0, 80) || null;
  const { error } = await db()
    .from("user_app_access")
    .upsert({ user_id: id, app_slug: app, enabled: true, role, scope, updated_by: me.id }, { onConflict: "user_id,app_slug" });
  if (error) back({ u: id, err: "Gagal menyimpan peran." });
  await audit("app_role_changed", { actor: me, targetUserId: id, detail: { app, role, scope } });
  back({ u: id, ok: "Peran tersimpan. Berlaku saat user membuka aplikasinya lagi." });
}

/** Role and active flag of a user in SLA Network. Saved straight into the SLA database; the role matrix stays in SLA. */
export async function setSlaRole(form: FormData) {
  const me = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  if (!slaConfigured()) back({ u: id, err: "Koneksi ke database SLA belum diatur (secret SLA_SUPABASE_SECRET_KEY)." });
  const roleId = z.string().uuid().safeParse(form.get("sla_role"));
  if (!roleId.success) back({ u: id, err: "Pilih role SLA." });
  const active = form.get("sla_active") === "on";
  const user = await loadUser(id);
  if (!user) back({ err: "User tidak ditemukan." });
  const err = await setSlaUser({ email: user.email, name: user.full_name, roleId: roleId.data, active });
  if (err) back({ u: id, err });
  if (active) {
    await db().from("user_app_access").upsert({ user_id: id, app_slug: SLA_SLUG, enabled: true, updated_by: me.id }, { onConflict: "user_id,app_slug" });
  }
  const { data: role } = await slaDb().from("roles").select("name").eq("id", roleId.data).maybeSingle();
  await audit("app_role_changed", { actor: me, targetUserId: id, detail: { app: SLA_SLUG, role: role?.name ?? roleId.data, scope: active ? null : "nonaktif" } });
  back({ u: id, ok: `Role SLA Network: ${role?.name ?? "?"}${active ? "" : " (nonaktif)"}. Berlaku saat user membuka SLA lagi.` });
}

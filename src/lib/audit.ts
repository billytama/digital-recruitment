import "server-only";
import { db } from "@/lib/supabase/admin";
import type { PlatformUser } from "@/lib/types";

export type AuditAction =
  | "login"
  | "login_denied"
  | "launch"
  | "user_invited"
  | "user_updated"
  | "access_changed"
  | "ors_linked"
  | "ors_unlinked"
  | "sessions_revoked"
  | "user_deactivated"
  | "user_reactivated"
  | "user_deleted"
  | "app_updated"
  | "ors_imported"
  | "access_requested"
  | "access_approved"
  | "access_rejected"
  | "app_role_changed"
  | "api_key_created"
  | "api_key_revoked";

export const AUDIT_LABEL: Record<AuditAction, string> = {
  login: "Login",
  login_denied: "Login ditolak",
  launch: "Buka aplikasi",
  user_invited: "Undang user",
  user_updated: "Ubah identitas",
  access_changed: "Ubah akses aplikasi",
  ors_linked: "Tautkan akun ORS",
  ors_unlinked: "Lepas tautan ORS",
  sessions_revoked: "Paksa logout",
  user_deactivated: "Nonaktifkan user",
  user_reactivated: "Aktifkan lagi",
  user_deleted: "Hapus user",
  app_updated: "Ubah aplikasi",
  access_requested: "Minta akses",
  access_approved: "Setujui akses",
  access_rejected: "Tolak akses",
  app_role_changed: "Ubah peran aplikasi",
  ors_imported: "Impor akun ORS",
  api_key_created: "Buat API key",
  api_key_revoked: "Cabut API key",
};

export async function audit(
  action: AuditAction,
  opts: { actor?: Pick<PlatformUser, "id" | "email"> | null; actorEmail?: string; targetUserId?: string | null; detail?: Record<string, unknown> } = {},
) {
  const { error } = await db()
    .from("audit_log")
    .insert({
      action,
      actor_id: opts.actor?.id ?? null,
      actor_email: opts.actor?.email ?? opts.actorEmail ?? null,
      target_user_id: opts.targetUserId ?? null,
      detail: opts.detail ?? {},
    });
  // Never block the user's action because the log write failed; surface it in server logs.
  if (error) console.error("audit_log insert failed", action, error.message);
}

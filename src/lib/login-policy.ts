import type { PlatformUser } from "@/lib/types";

export type LoginDecision =
  | { kind: "deny"; reason: "inactive" | "other_account" | "pending" }
  | { kind: "request" }
  | { kind: "allow"; existing: PlatformUser }
  | { kind: "bootstrap" };

/**
 * Who may log in with Google: any Google account (any domain), as long as its email is in
 * the platform user list and not deactivated. BOOTSTRAP_ADMIN_EMAILS lets the first admin in.
 * An email that was never invited becomes an access request (status 'pending') for an Admin to approve.
 */
export function decideLogin(args: {
  email: string;
  authUserId: string;
  row: PlatformUser | null;
  bootstrapAdmins: string[];
}): LoginDecision {
  const email = args.email.toLowerCase();
  const row = args.row;
  if (!row) {
    return args.bootstrapAdmins.includes(email) ? { kind: "bootstrap" } : { kind: "request" };
  }
  if (row.status === "inactive") return { kind: "deny", reason: "inactive" };
  if (row.status === "pending") return { kind: "deny", reason: "pending" };
  // The invite was already claimed by a different Supabase account with the same email (e.g. deleted and re-created).
  if (row.auth_user_id && row.auth_user_id !== args.authUserId) return { kind: "deny", reason: "other_account" };
  return { kind: "allow", existing: row };
}

export const LOGIN_ERROR_TEXT: Record<string, string> = {
  not_invited: "Email ini belum diundang. Minta Admin platform menambahkan kamu di Pengaturan → User.",
  pending: "Permintaan aksesmu sudah dikirim dan menunggu persetujuan Admin platform. Coba masuk lagi setelah disetujui.",
  inactive: "Akun kamu dinonaktifkan. Hubungi Admin platform.",
  other_account: "Email ini sudah tertaut ke akun lain. Hubungi Admin platform.",
  no_email: "Akun Google tidak mengirim alamat email. Coba akun lain.",
  oauth: "Login Google gagal. Coba lagi.",
};

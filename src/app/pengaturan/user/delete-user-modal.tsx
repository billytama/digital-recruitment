import Link from "next/link";
import { Notice, Scrim } from "@/components/overlay";
import { initials } from "@/components/user-menu";
import type { PlatformUser } from "@/lib/types";
import type { ListParams } from "./data";
import { deleteUser } from "./actions";

export function DeleteUserModal({ user, orsUserId, params, closeHref }: { user: PlatformUser; orsUserId: string | null; params: ListParams; closeHref: string }) {
  return (
    <>
      <Scrim closeHref={closeHref} />
      <form action={deleteUser} role="dialog" aria-label={`Hapus ${user.full_name}`} className="fixed left-1/2 top-1/2 z-50 flex w-[520px] max-w-[95vw] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl bg-white p-7 shadow-[0_16px_48px_#0e3b5e40]">
        <input type="hidden" name="id" value={user.id} />
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <h2 className="text-xl font-bold">Hapus user?</h2>
            <p className="text-[13px] font-medium text-redup">Tidak bisa dibatalkan. Kalau orangnya mungkin balik lagi, pakai Nonaktifkan saja.</p>
          </div>
          <Link href={closeHref} className="text-lg text-redup" aria-label="Tutup">✕</Link>
        </div>

        <div className="flex items-center gap-3 rounded-xl bg-halaman px-3.5 py-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-biru-muda text-xs font-bold text-biru-tegas">{initials(user.full_name)}</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.full_name}{user.is_platform_admin && <span className="badge ml-2 bg-tan-muda !px-2 !text-[11px] text-tan-teks">Admin</span>}</p>
            <p className="truncate text-xs text-redup">{user.email}</p>
          </div>
        </div>

        <ul className="list-disc space-y-1 pl-5 text-[13px] text-teks-2">
          <li>Akun platform, akses aplikasi, dan sesi login-nya dihapus. User langsung keluar dari semua aplikasi.</li>
          <li>{orsUserId ? `Tautan ke akun ORS ${orsUserId} dilepas. Akun di ORS-nya sendiri tidak berubah.` : "User ini tidak punya tautan ORS."}</li>
          <li>Riwayat di Log aktivitas tetap disimpan.</li>
          <li>Email ini bisa diundang lagi nanti sebagai user baru.</li>
        </ul>

        <Notice err={params.err} />

        <label className="block">
          <span className="caps">Ketik email user untuk konfirmasi</span>
          <input name="confirm_email" autoComplete="off" required placeholder={user.email} className="input mt-1.5" />
        </label>

        <div className="flex items-center justify-end gap-2.5">
          <Link href={closeHref} className="btn btn-secondary">Batal</Link>
          <button className="btn bg-[#c2412f] text-white hover:bg-[#a8361f]">Hapus permanen</button>
        </div>
      </form>
    </>
  );
}

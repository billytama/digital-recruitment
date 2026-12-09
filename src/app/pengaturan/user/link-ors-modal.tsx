import Link from "next/link";
import { Notice, Scrim } from "@/components/overlay";
import { initials } from "@/components/user-menu";
import { maskNik } from "@/lib/nik";
import type { PlatformUser } from "@/lib/types";
import type { ListParams, OrsCandidate } from "./data";
import { linkOrs } from "./actions";

const MATCH = {
  email_nik: { label: "Email & NIK cocok", cls: "bg-[#e3f5ec] text-[#1e7f4f]" },
  email: { label: "Email cocok", cls: "bg-[#e3f5ec] text-[#1e7f4f]" },
  nik: { label: "NIK cocok", cls: "bg-[#e3f5ec] text-[#1e7f4f]" },
};

export function LinkOrsModal({ user, current, candidates, params, closeHref }: { user: PlatformUser; current: string | null; candidates: OrsCandidate[]; params: ListParams; closeHref: string }) {
  const firstPick = candidates.find((c) => !c.linkedTo && c.match)?.ors_user_id ?? current ?? undefined;
  return (
    <>
      <Scrim closeHref={closeHref} />
      <div role="dialog" aria-label="Tautkan akun ORS" className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[600px] max-w-[95vw] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl bg-white p-7 shadow-[0_16px_48px_#0e3b5e40]">
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <h2 className="text-xl font-bold">Tautkan akun ORS</h2>
            <p className="text-[13px] font-medium text-redup">Pilih akun yang sudah ada di ORS. User ORS dibuat dan dikelola di ORS, di sini cuma ditautkan.</p>
          </div>
          <Link href={closeHref} className="text-lg text-redup" aria-label="Tutup">✕</Link>
        </div>

        <div className="flex items-center gap-3 rounded-xl bg-halaman px-3.5 py-3">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-biru-muda text-[11px] font-bold text-biru-tegas">{initials(user.full_name)}</span>
          <div className="min-w-0">
            <p className="caps">User platform</p>
            <p className="truncate text-[13px] font-medium">{user.full_name} · {user.email} · NIK {maskNik(user.nik_last4)}</p>
          </div>
        </div>

        <form action="/pengaturan/user" className="flex gap-2">
          <input type="hidden" name="u" value={user.id} />
          <input type="hidden" name="tautkan" value="1" />
          {params.q && <input type="hidden" name="q" value={params.q} />}
          <input name="cari" defaultValue={params.cari} autoFocus placeholder="Cari username, nama, email, atau ID ORS…" className="input" />
          <button className="btn btn-secondary">Cari</button>
        </form>

        <Notice err={params.err} />

        <form action={linkOrs} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={user.id} />
          <div className="overflow-hidden rounded-xl border border-garis">
            <div className="flex items-center bg-halaman px-3.5 py-2">
              <span className="caps flex-1">{candidates.length ? `${candidates.length} akun ditemukan di ORS` : params.cari ? "Tidak ada akun ORS yang cocok" : "Belum ada saran otomatis — cari dulu"}</span>
              <span className="text-[11px] font-bold text-redup">hanya-baca</span>
            </div>
            {candidates.map((c) => {
              const disabled = !!c.linkedTo;
              const m = c.match ? MATCH[c.match] : null;
              return (
                <label key={c.ors_user_id} className={`flex items-center gap-3 border-t border-garis-baris px-3.5 py-3 ${disabled ? "opacity-60" : "cursor-pointer has-[:checked]:bg-biru-muda"}`}>
                  <input type="radio" name="ors_user_id" value={c.ors_user_id} disabled={disabled} defaultChecked={c.ors_user_id === firstPick} className="h-4 w-4 accent-[#2f78a6]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{c.username}{c.ors_user_id === current && <span className="ml-2 text-xs font-medium text-redup">(tautan sekarang)</span>}</span>
                    <span className="block truncate text-xs text-redup">{[c.full_name, c.ors_user_id, c.role_label, c.location].filter(Boolean).join(" · ")}</span>
                  </span>
                  {disabled ? (
                    <span className="badge bg-[#eef3f7] text-[#5a7187]">Sudah tertaut ke {c.linkedTo}</span>
                  ) : m ? (
                    <span className={`badge ${m.cls}`}>{m.label}</span>
                  ) : user.nik_hash && c.nik_hash && c.nik_hash !== user.nik_hash ? (
                    <span className="badge bg-[#fff4dc] text-[#9a6200]">NIK beda</span>
                  ) : null}
                </label>
              );
            })}
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-tan-muda px-3.5 py-3 text-xs font-medium text-tan-teks">
            <span className="flex-1">Akunnya belum ada di ORS? Buat dulu di ORS, lalu perbarui daftar akun ORS di Pengaturan → Aplikasi. Platform tidak membuat user ORS.</span>
            <Link href="/pengaturan/aplikasi#ors" className="btn btn-sm bg-white text-tan-teks">Impor akun ORS</Link>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="flex-1 text-xs text-redup">Perubahan tautan dicatat di Log aktivitas.</span>
            <Link href={closeHref} className="btn btn-secondary">Batal</Link>
            <button className="btn btn-primary" disabled={!candidates.some((c) => !c.linkedTo)}>Tautkan akun</button>
          </div>
        </form>
      </div>
    </>
  );
}

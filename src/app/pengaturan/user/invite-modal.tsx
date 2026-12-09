import Link from "next/link";
import { AppChip } from "@/components/app-glyph";
import { Notice, Scrim } from "@/components/overlay";
import type { App } from "@/lib/types";
import type { ListParams } from "./data";
import { inviteUser } from "./actions";

export function InviteModal({ apps, params, closeHref }: { apps: App[]; params: ListParams; closeHref: string }) {
  return (
    <>
      <Scrim closeHref={closeHref} />
      <form action={inviteUser} role="dialog" aria-label="Undang user baru" className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[620px] max-w-[95vw] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl bg-white p-7 shadow-[0_16px_48px_#0e3b5e40]">
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <h2 className="text-xl font-bold">Undang user baru</h2>
            <p className="text-[13px] font-medium text-redup">User cukup masuk dengan akun Google yang email-nya sama. Domain apa pun boleh.</p>
          </div>
          <Link href={closeHref} className="text-lg text-redup" aria-label="Tutup">✕</Link>
        </div>
        <Notice err={params.err} />
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="caps">Nama lengkap</span><input name="full_name" required className="input mt-1.5" /></label>
          <label className="block"><span className="caps">NIK (opsional)</span><input name="nik" inputMode="numeric" placeholder="16 digit" className="input mt-1.5" /></label>
        </div>
        <label className="block"><span className="caps">Email Google (untuk login)</span><input name="email" type="email" required autoFocus className="input mt-1.5" /></label>

        <div>
          <p className="caps">Akses aplikasi</p>
          <p className="text-xs text-redup">Yang dicentang muncul di launcher user.</p>
        </div>
        {apps.map((a) =>
          a.separate_identity ? (
            <div key={a.slug} className="flex items-center gap-3 rounded-xl border border-garis bg-halaman px-3.5 py-2.5">
              <span className="h-[18px] w-[18px] rounded-[5px] border border-[#d5e1eb] bg-[#eef3f7]" />
              <AppChip slug={a.slug} icon={a.icon} dashed />
              <span className="flex-1">
                <span className="block text-sm font-semibold text-redup">{a.name}</span>
                <span className="block text-xs text-redup">Tautkan nanti. Akun {a.name} dibuat di {a.name}, lalu ditautkan dari detail user.</span>
              </span>
              <span className="badge bg-biru-muda text-biru-tegas">Akun terpisah</span>
            </div>
          ) : (
            <label key={a.slug} className="flex cursor-pointer items-center gap-3 rounded-xl border border-garis px-3.5 py-2.5 has-[:checked]:border-biru">
              <input type="checkbox" name="apps" value={a.slug} defaultChecked className="h-[18px] w-[18px] accent-[#2f78a6]" />
              <AppChip slug={a.slug} icon={a.icon} />
              <span className="flex-1">
                <span className="block text-sm font-semibold">{a.name}</span>
                <span className="block text-xs text-redup">Peran diatur di {a.name} setelah user aktif.</span>
              </span>
            </label>
          ),
        )}
        <div className="mt-2 flex items-center gap-2.5">
          <span className="flex-1 text-xs text-redup">Belum ada email otomatis: kabari user untuk login di halaman Digital Recruitment.</span>
          <Link href={closeHref} className="btn btn-secondary">Batal</Link>
          <button className="btn btn-primary">Simpan undangan</button>
        </div>
      </form>
    </>
  );
}

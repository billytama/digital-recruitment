import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { AppGlyph } from "@/components/app-glyph";
import { Notice } from "@/components/overlay";
import { formatDateTime } from "@/lib/format";
import type { App } from "@/lib/types";
import { importOrs, updateApp } from "./actions";

export default async function AppsPage({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  await requireAdmin();
  const { ok, err } = await searchParams;
  const admin = db();
  const [{ data: apps }, { count: orsCount }, { data: lastImport }] = await Promise.all([
    admin.from("apps").select("*").order("sort_order"),
    admin.from("ors_accounts").select("ors_user_id", { count: "exact", head: true }),
    admin.from("ors_accounts").select("imported_at").order("imported_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

  return (
    <div className="max-w-[880px] space-y-5">
      <div>
        <h1 className="text-[28px] font-bold">Aplikasi</h1>
        <p className="text-sm font-medium text-teks-2">Alamat tiap aplikasi di launcher, dan cara membukanya.</p>
      </div>
      <Notice ok={ok} err={err} />

      {((apps ?? []) as App[]).map((a) => (
        <form key={a.slug} action={updateApp} className="card flex gap-5 p-5">
          <input type="hidden" name="slug" value={a.slug} />
          <AppGlyph kind={a.icon} size={56} />
          <div className="grid flex-1 grid-cols-2 gap-3">
            <label className="block"><span className="caps">Nama di launcher</span><input name="name" defaultValue={a.name} className="input mt-1.5" /></label>
            <label className="block"><span className="caps">Cara membuka</span>
              <select name="launch_mode" defaultValue={a.launch_mode} className="input mt-1.5">
                <option value="token">Langsung masuk (kirim token)</option>
                <option value="link">Buka link saja (login sendiri)</option>
              </select>
            </label>
            <label className="col-span-2 block"><span className="caps">{a.launch_mode === "token" ? "URL penerima token (POST)" : "URL aplikasi"}</span>
              <input name="launch_url" defaultValue={a.launch_url} className="input mt-1.5 font-mono !text-[13px]" /></label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="enabled" defaultChecked={a.enabled} className="h-4 w-4 accent-[#2f78a6]" /> Tampil di launcher
            </label>
            <div className="flex justify-end"><button className="btn btn-primary btn-sm">Simpan</button></div>
          </div>
        </form>
      ))}

      <section id="ors" className="card space-y-3 p-5">
        <div>
          <p className="caps">Daftar akun ORS (hanya-baca)</p>
          <p className="mt-1 text-[13px] text-teks-2">
            ORS punya DB dan master user sendiri. Untuk menautkan user, platform butuh salinan daftar akun ORS. Ekspor dari ORS/Metabase sebagai CSV dengan kolom
            <code className="mx-1 rounded bg-halaman px-1.5 text-xs">ors_user_id, username, full_name, email, nik, role, location, active</code>
            (tiga pertama wajib). Impor ulang kapan saja; baris dengan ors_user_id sama diperbarui. NIK hanya disimpan sebagai hash + 4 digit akhir.
          </p>
          <p className="mt-1 text-xs text-redup">
            Sekarang: {orsCount ?? 0} akun{lastImport?.imported_at ? ` · impor terakhir ${formatDateTime(lastImport.imported_at)}` : ""}.
          </p>
        </div>
        <form action={importOrs} className="flex items-center gap-3">
          <input type="file" name="file" accept=".csv,text/csv" required className="input !w-auto flex-1" />
          <button className="btn btn-primary">Impor CSV</button>
        </form>
      </section>
    </div>
  );
}

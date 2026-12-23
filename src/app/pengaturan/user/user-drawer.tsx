import Link from "next/link";
import { AppChip } from "@/components/app-glyph";
import { initials } from "@/components/user-menu";
import { Notice, Scrim, Toggle } from "@/components/overlay";
import { formatDateTime, formatWhen } from "@/lib/format";
import { maskNik } from "@/lib/nik";
import type { App, PlatformUser } from "@/lib/types";
import type { getUserDetail, ListParams, SlaInfo } from "./data";
import { approveUser, forceLogout, rejectUser, setAccess, setActive, setAppRole, setSlaRole, unlinkOrs, updateIdentity } from "./actions";
import { STATUS, href } from "./shared";

type Detail = NonNullable<Awaited<ReturnType<typeof getUserDetail>>>;

export function UserDrawer({ detail, apps, me, params, closeHref, scopes, sla }: { detail: Detail; apps: App[]; me: PlatformUser; params: ListParams; closeHref: string; scopes: Record<string, string[]>; sla: SlaInfo }) {
  const { user, access, ors, roles } = detail;
  const pending = user.status === "pending";
  const st = STATUS[user.status];
  const self = user.id === me.id;
  return (
    <>
      <Scrim closeHref={closeHref} />
      <aside role="dialog" aria-modal="true" className="fixed inset-0 z-40 m-auto flex h-[min(88vh,900px)] w-[min(1080px,94vw)] flex-col overflow-hidden rounded-2xl bg-halaman shadow-[0_24px_64px_#0e3b5e55]" aria-label={`Detail ${user.full_name}`}>
        <header className="flex items-center gap-3.5 border-b border-garis bg-kartu px-7 pb-4 pt-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-biru-muda font-bold text-biru-tegas">{initials(user.full_name)}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-xl font-bold">{user.full_name}</h2>
              <span className={`badge ${st.cls}`}>{st.label}</span>
            </div>
            <p className="truncate text-xs font-medium text-redup">
              {user.email} · {pending ? `minta akses ${formatWhen(user.requested_at ?? user.invited_at)}` : user.status === "invited" ? `diundang ${formatWhen(user.invited_at)}` : `terakhir masuk ${formatWhen(user.last_login_at).toLowerCase()}`}
            </p>
          </div>
          <Link href={closeHref} className="grid h-9 w-9 place-items-center rounded-full text-xl text-redup hover:bg-halaman hover:text-teks" aria-label="Tutup">✕</Link>
        </header>

        <div className="flex-1 overflow-y-auto px-7 py-5">
          <Notice ok={params.ok} err={params.tautkan ? undefined : params.err} />
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="space-y-4">

          {pending && (
            <form action={approveUser} className="card space-y-3 border-2 border-biru-tegas p-5">
              <input type="hidden" name="id" value={user.id} />
              <div>
                <p className="caps">Permintaan akses</p>
                <p className="text-xs text-redup">Orang ini masuk dengan Google tanpa undangan. Pilih aplikasi dan perannya, lalu setujui. Sebelum disetujui dia tidak bisa masuk.</p>
              </div>
              {apps.filter((a) => !a.separate_identity).map((a) => (
                <div key={a.slug} className="rounded-lg bg-halaman p-3">
                  <label className="flex items-center gap-2.5 text-sm font-semibold"><input type="checkbox" name="apps" value={a.slug} className="h-4 w-4 accent-biru-tegas" /><AppChip slug={a.slug} icon={a.icon} /> {a.name}</label>
                  {(a.roles?.length ?? 0) > 0 && <RoleFields app={a} role={null} scope={null} scopes={scopes[a.slug] ?? []} prefix />}
                  {a.slug === "sla-network" && sla.configured && sla.roles.length > 0 && (
                    <label className="mt-2 block"><span className="caps">Role SLA</span>
                      <select name="slarole_sla-network" defaultValue={sla.roles.find((r) => r.code === "recruitment")?.id ?? ""} className="input mt-1 !py-1.5 text-sm">
                        <option value="">Pilih nanti</option>
                        {sla.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                      </select>
                    </label>
                  )}
                </div>
              ))}
              <div className="flex justify-end gap-2">
                <button formAction={rejectUser} className="btn btn-sm text-bahaya hover:bg-bahaya-muda">Tolak</button>
                <button className="btn btn-primary btn-sm">Setujui</button>
              </div>
            </form>
          )}

          <form action={updateIdentity} className="card space-y-3 p-5">
            <input type="hidden" name="id" value={user.id} />
            <div>
              <p className="caps">Identitas</p>
              <p className="text-xs text-redup">Akun platform. Login pakai Google dengan email ini.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="caps">Nama lengkap</span>
                <input name="full_name" defaultValue={user.full_name} required className="input mt-1.5" /></label>
              <label className="block"><span className="caps">NIK</span>
                <input name="nik" inputMode="numeric" placeholder={maskNik(user.nik_last4)} className="input mt-1.5" /></label>
            </div>
            <label className="block"><span className="caps">Email Google (untuk login)</span>
              <input name="email" type="email" defaultValue={user.email} readOnly={!!user.auth_user_id} className="input mt-1.5" />
              {user.auth_user_id && <span className="mt-1 block text-xs text-redup">Terkunci karena user sudah pernah login.</span>}</label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="is_admin" defaultChecked={user.is_platform_admin} disabled={self} className="h-4 w-4 accent-biru-tegas" />
              Admin platform (bisa buka Pengaturan)
              {self && <input type="hidden" name="is_admin" value="on" />}
            </label>
            <div className="flex justify-end"><button className="btn btn-primary btn-sm">Simpan identitas</button></div>
          </form>

          <section className="card space-y-3 p-5">
            <p className="caps">Keamanan</p>
            <div className="flex flex-wrap items-center gap-2">
              <form action={forceLogout}>
                <input type="hidden" name="id" value={user.id} />
                <button className="btn btn-secondary btn-sm" disabled={!user.auth_user_id}>Paksa logout</button>
              </form>
              <span className="flex-1" />
              {!self && (
                <Link href={href(params, { u: undefined, hapus: user.id, ok: undefined, err: undefined })} className="btn btn-sm text-bahaya hover:bg-bahaya-muda">
                  Hapus user
                </Link>
              )}
              {!self && (
                <form action={setActive}>
                  <input type="hidden" name="id" value={user.id} />
                  <input type="hidden" name="active" value={user.status === "inactive" ? "1" : "0"} />
                  {user.status === "inactive"
                    ? <button className="btn btn-secondary btn-sm">Aktifkan lagi</button>
                    : <button className="btn btn-danger btn-sm">Nonaktifkan</button>}
                </form>
              )}
            </div>
            <p className="text-xs text-redup">Nonaktif = tidak bisa login ke semua aplikasi. Tautan ORS tetap disimpan, akun ORS-nya tidak ikut berubah. Password tidak dikelola di sini karena login lewat Google.</p>
          </section>
          </div>

          <section className="card space-y-2 p-5">
            <div>
              <p className="caps">Akses aplikasi</p>
              <p className="text-xs text-redup">Yang aktif muncul di launcher user. Untuk aplikasi yang punya pilihan peran, peran diatur di sini dan dipakai aplikasinya setiap kali dibuka.</p>
            </div>
            {apps.map((a) => {
              const on = access.get(a.slug) ?? false;
              return (
                <div key={a.slug} className="flex items-start gap-3 py-1.5">
                  <AppChip slug={a.slug} icon={a.icon} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      {a.name}
                      {a.separate_identity && <span className="badge bg-biru-muda text-biru-tegas">Akun terpisah</span>}
                      {!a.enabled && <span className="badge bg-netral text-teks-3">App nonaktif</span>}
                    </p>
                    <p className="text-xs text-redup">
                      {a.separate_identity
                        ? "DB & master user terpisah. Platform hanya menautkan akun; data user ORS tetap dikelola di ORS."
                        : (a.roles?.length ?? 0) > 0 || a.slug === "sla-network" ? "Peran diatur di sini." : `Peran & cakupan diatur di ${a.name}.`}
                    </p>
                    {a.slug === "sla-network" && !pending && <SlaRoleForm userId={user.id} sla={sla} on={on} />}
                    {on && !pending && (a.roles?.length ?? 0) > 0 && (
                      <form action={setAppRole} className="mt-2 rounded-lg bg-halaman p-2.5">
                        <input type="hidden" name="id" value={user.id} />
                        <input type="hidden" name="app" value={a.slug} />
                        <RoleFields app={a} role={roles.get(a.slug)?.role ?? null} scope={roles.get(a.slug)?.scope ?? null} scopes={scopes[a.slug] ?? []} />
                        {!roles.get(a.slug)?.role && <p className="mt-1.5 text-[11px] text-peringatan">Belum diatur di sini: {a.name} memakai peran yang sudah ada di aplikasinya (atau Viewer untuk user baru).</p>}
                        <div className="mt-2 flex justify-end"><button className="btn btn-secondary btn-sm">Simpan peran</button></div>
                      </form>
                    )}
                    {a.separate_identity && (
                      <div className="mt-2 flex items-center gap-2.5 rounded-lg bg-biru-muda px-3 py-2.5">
                        {ors ? (
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold text-redup">Tertaut ke akun ORS · {formatDateTime(ors.linked_at)}</p>
                            <p className="truncate text-sm font-semibold">{ors.account?.username ?? "?"} · {ors.ors_user_id}</p>
                          </div>
                        ) : (
                          <p className="flex-1 text-[13px] font-medium text-teks-2">Belum tertaut ke akun ORS.</p>
                        )}
                        <Link href={href(params, { u: user.id, tautkan: "1", ok: undefined, err: undefined })} className="btn btn-secondary btn-sm">
                          {ors ? "Ganti tautan" : "Tautkan"}
                        </Link>
                        {ors && (
                          <form action={unlinkOrs}>
                            <input type="hidden" name="id" value={user.id} />
                            <button className="btn btn-sm text-redup hover:text-bahaya">Lepas</button>
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                  <form action={setAccess}>
                    <input type="hidden" name="id" value={user.id} />
                    <input type="hidden" name="app" value={a.slug} />
                    <input type="hidden" name="enabled" value={on ? "0" : "1"} />
                    <button aria-label={`${on ? "Matikan" : "Aktifkan"} akses ${a.name}`} aria-pressed={on}><Toggle on={on} /></button>
                  </form>
                </div>
              );
            })}
          </section>
          </div>
        </div>
        <footer className="border-t border-garis bg-kartu px-7 py-3.5 text-xs text-redup">
          Semua perubahan dicatat di <Link href={`/pengaturan/log?user=${user.id}`} className="font-semibold text-biru-tegas">Log aktivitas</Link>.
        </footer>
      </aside>
    </>
  );
}

function RoleFields({ app, role, scope, scopes, prefix }: { app: App; role: string | null; scope: string | null; scopes: string[]; prefix?: boolean }) {
  const n = (k: string) => (prefix ? `${k}_${app.slug}` : k);
  // A role deleted in the module must be chosen again; without this the browser would preselect the first one (Admin).
  const gone = role !== null && !app.roles!.some((r) => r.value === role);
  const opts = scope && !scopes.includes(scope) ? [scope, ...scopes] : scopes;
  return (
    <div className="mt-2 grid grid-cols-2 gap-2">
      <label className="block"><span className="caps">Peran</span>
        <select name={n("role")} defaultValue={gone ? "" : (role ?? "viewer")} required className="input mt-1 !py-1.5 text-sm">
          {gone && <option value="" disabled>Role lama sudah dihapus, pilih lagi</option>}
          {app.roles!.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </label>
      {app.scope_label && (
        <label className="block"><span className="caps">{app.scope_label}</span>
          {opts.length ? (
            <select name={n("scope")} defaultValue={scope ?? ""} className="input mt-1 !py-1.5 text-sm">
              <option value="">Semua</option>
              {opts.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          ) : (
            <input name={n("scope")} defaultValue={scope ?? ""} placeholder="Semua" className="input mt-1 !py-1.5 text-sm" />
          )}
        </label>
      )}
    </div>
  );
}

function SlaRoleForm({ userId, sla, on }: { userId: string; sla: SlaInfo; on: boolean }) {
  if (!sla.configured) return <p className="mt-2 rounded-lg bg-peringatan-muda px-3 py-2 text-[11px] font-medium text-peringatan">Koneksi ke database SLA belum diatur, jadi role SLA belum bisa dipilih di sini (secret SLA_SUPABASE_SECRET_KEY).</p>;
  if (sla.error) return <p className="mt-2 rounded-lg bg-bahaya-muda px-3 py-2 text-[11px] font-medium text-bahaya">{sla.error}</p>;
  const u = sla.user;
  return (
    <form action={setSlaRole} className="mt-2 rounded-lg bg-halaman p-2.5">
      <input type="hidden" name="id" value={userId} />
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <label className="block"><span className="caps">Role SLA</span>
          <select name="sla_role" defaultValue={u?.role_id ?? sla.roles.find((r) => r.code === "recruitment")?.id ?? ""} className="input mt-1 !py-1.5 text-sm">
            {!u && <option value="" disabled>Pilih role</option>}
            {sla.roles.map((r) => <option key={r.id} value={r.id}>{r.name}{r.is_system ? " (sistem)" : ""}</option>)}
          </select>
        </label>
        <label className="flex h-[38px] items-center gap-2 text-sm font-medium"><input type="checkbox" name="sla_active" defaultChecked={u ? u.is_active : on} className="h-4 w-4 accent-biru-tegas" /> Aktif</label>
      </div>
      <p className="mt-1.5 text-[11px] text-redup">
        {u ? `Terdaftar di SLA${u.auth_user_id ? ", sudah pernah login" : ", belum pernah login"}${u.is_active ? "" : " · nonaktif"}.` : "Belum terdaftar di SLA. Simpan role supaya bisa masuk."} Hak tiap role diatur di SLA › Master › Roles &amp; access.
      </p>
      <div className="mt-2 flex justify-end"><button className="btn btn-secondary btn-sm">Simpan role SLA</button></div>
    </form>
  );
}

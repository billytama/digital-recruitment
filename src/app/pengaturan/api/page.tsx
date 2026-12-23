import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { Notice } from "@/components/overlay";
import { formatDateTime, formatWhen } from "@/lib/format";
import { RATE_LIMIT_PER_MINUTE } from "@/lib/api/keys";
import { ENDPOINTS } from "@/lib/api/spec";
import { CreateKey } from "./create-key";
import { revokeApiKey } from "./actions";

type Key = { id: string; name: string; key_prefix: string; scopes: string[]; expires_at: string | null; revoked_at: string | null; created_at: string; last_used_at: string | null; total_calls: number };

export default async function ApiPage({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  await requireAdmin();
  const { ok, err } = await searchParams;
  const { data, error } = await db().from("api_keys").select("id,name,key_prefix,scopes,expires_at,revoked_at,created_at,last_used_at,total_calls").order("created_at", { ascending: false });
  const keys = (data ?? []) as Key[];
  const now = new Date().toISOString();
  const base = `${env.siteUrl()}/api/v1`;
  const modules = [...new Set(ENDPOINTS.map((e) => e.module))];
  return (
    <div className="max-w-[1280px] space-y-5">
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <h1 className="text-[28px] font-bold">Open API</h1>
          <p className="text-sm font-medium text-teks-2">Satu pintu untuk sistem lain membaca data Digital Recruitment, Productivity RO, dan SLA Network. Hanya baca.</p>
        </div>
        <a href="/api/openapi.json" target="_blank" rel="noreferrer" className="btn btn-secondary">File OpenAPI ↗</a>
      </div>
      <Notice ok={ok} err={err ?? (error ? "Daftar API key belum bisa dibaca." : undefined)} />

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <section className="card overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-halaman"><tr className="caps"><th className="px-5 py-2.5 font-semibold">API key</th><th className="px-3 py-2.5 font-semibold">Scope</th><th className="px-3 py-2.5 font-semibold">Pemakaian</th><th className="px-3 py-2.5 font-semibold">Berlaku sampai</th><th className="px-5 py-2.5" /></tr></thead>
              <tbody>
                {keys.map((k) => {
                  const expired = k.expires_at !== null && k.expires_at <= now;
                  return (
                    <tr key={k.id} className={`border-t border-garis-baris align-top ${k.revoked_at || expired ? "text-redup" : ""}`}>
                      <td className="px-5 py-3"><p className="font-semibold">{k.name}</p><code className="text-xs text-redup">{k.key_prefix}…</code></td>
                      <td className="px-3 py-3"><div className="flex flex-wrap gap-1">{k.scopes.map((s) => <span key={s} className="badge bg-biru-muda text-biru-tegas">{s}</span>)}</div></td>
                      <td className="px-3 py-3"><p>{Number(k.total_calls).toLocaleString("id-ID")} request</p><p className="text-xs text-redup">{formatWhen(k.last_used_at)}</p></td>
                      <td className="px-3 py-3">{k.revoked_at ? <span className="badge bg-netral text-teks-3">Dicabut</span> : expired ? <span className="badge bg-peringatan-muda text-peringatan">Kedaluwarsa</span> : k.expires_at ? formatDateTime(k.expires_at) : "Tanpa batas"}</td>
                      <td className="px-5 py-3 text-right">
                        {!k.revoked_at && (
                          <details className="relative inline-block text-left">
                            <summary className="cursor-pointer list-none text-xs font-semibold text-bahaya">Cabut</summary>
                            <form action={revokeApiKey} className="absolute right-0 z-10 mt-1 w-60 rounded-xl border border-garis bg-kartu p-3 shadow-lg">
                              <input type="hidden" name="id" value={k.id} />
                              <p className="text-xs text-teks-2">Sistem yang memakai key ini langsung ditolak. Tidak bisa dibatalkan.</p>
                              <button className="btn btn-danger btn-sm mt-2">Ya, cabut</button>
                            </form>
                          </details>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!keys.length && <tr><td colSpan={5} className="px-5 py-8 text-center text-redup">Belum ada API key. Selama kosong, tidak ada sistem luar yang bisa membaca data.</td></tr>}
              </tbody>
            </table>
          </section>

          <section className="card space-y-5 p-5">
            <div>
              <p className="text-base font-bold">Endpoint</p>
              <p className="mt-1 text-[13px] text-teks-2">Alamat dasar <code className="rounded bg-halaman px-1.5 text-xs">{base}</code>. Kirim key di header <code className="rounded bg-halaman px-1.5 text-xs">Authorization: Bearer &lt;key&gt;</code>. Maksimal {RATE_LIMIT_PER_MINUTE} request per menit.</p>
            </div>
            {modules.map((m) => (
              <div key={m}>
                <p className="caps">{m}</p>
                <ul className="mt-1.5 divide-y divide-garis-baris">
                  {ENDPOINTS.filter((e) => e.module === m).map((e) => (
                    <li key={e.path} className="grid grid-cols-[180px_1fr_auto] items-baseline gap-3 py-2 text-sm">
                      <code className="text-[13px] font-semibold">{e.path}</code>
                      <span className="text-teks-2">{e.summary}{e.params && <span className="block text-xs text-redup">{e.params.map((p) => `${p.name}${p.required ? " (wajib)" : ""}`).join(", ")}</span>}</span>
                      <span className="text-xs text-redup">{e.scope ?? "semua key"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div>
              <p className="caps">Contoh</p>
              <pre className="mt-1.5 overflow-x-auto rounded-lg bg-halaman p-3 text-xs">{`curl -H "Authorization: Bearer $DIGIREC_API_KEY" \\\n  "${base}/productivity?month=2026-10"`}</pre>
            </div>
            <p className="text-xs text-redup">Nama kandidat dan NIK tidak pernah dikirim. ORS dan QA Recruitment belum punya data di platform ini, jadi belum ada endpoint-nya.</p>
          </section>
        </div>
        <div className="order-first xl:order-none"><CreateKey /></div>
      </div>
    </div>
  );
}

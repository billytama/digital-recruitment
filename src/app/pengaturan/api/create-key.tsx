"use client";

import { useActionState, useState } from "react";
import { SCOPES } from "@/lib/api/keys";
import { createApiKey, type CreateState } from "./actions";

export function CreateKey() {
  const [state, action, pending] = useActionState<CreateState, FormData>(createApiKey, {});
  const [copied, setCopied] = useState(false);
  const [closed, setClosed] = useState<string | null>(null);
  if (state.key && closed !== state.key) {
    return (
      <div className="card space-y-3 p-5" role="status">
        <p className="text-base font-bold">API key untuk {state.name}</p>
        <p className="rounded-lg bg-peringatan-muda px-3 py-2 text-[13px] font-medium text-peringatan">Salin sekarang dan simpan di tempat aman. Key ini hanya tampil sekali. Jangan kirim lewat chat atau email.</p>
        <code className="block break-all rounded-lg bg-halaman px-3 py-2.5 text-[13px]">{state.key}</code>
        <div className="flex gap-2">
          <button type="button" className="btn btn-primary btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(state.key!); setCopied(true); } catch { setCopied(false); } }}>{copied ? "Tersalin ✓" : "Salin"}</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setClosed(state.key!); setCopied(false); }}>Sudah disimpan</button>
        </div>
      </div>
    );
  }
  return (
    <form action={action} className="card space-y-4 p-5">
      <p className="text-base font-bold">Buat API key</p>
      {state.error && <p role="alert" className="rounded-lg bg-bahaya-muda px-3 py-2 text-[13px] font-medium text-bahaya">{state.error}</p>}
      <label className="block"><span className="caps">Dipakai oleh</span><input name="name" required minLength={2} maxLength={80} placeholder="mis. Metabase, ORS" className="input mt-1.5" /></label>
      <fieldset>
        <legend className="caps">Data yang boleh dibaca</legend>
        <div className="mt-2 space-y-1.5">
          {Object.entries(SCOPES).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2.5 text-sm font-medium"><input type="checkbox" name="scopes" value={k} className="h-4 w-4 accent-biru-tegas" />{label}<code className="ml-auto text-[11px] text-redup">{k}</code></label>
          ))}
        </div>
      </fieldset>
      <label className="block"><span className="caps">Masa berlaku</span>
        <select name="days" defaultValue="365" className="input mt-1.5"><option value="30">30 hari</option><option value="90">90 hari</option><option value="365">1 tahun</option><option value="0">Tanpa batas</option></select>
      </label>
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Membuat…" : "Buat key"}</button>
    </form>
  );
}

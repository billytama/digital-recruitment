"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";
import { hashApiKey, isScope, newApiKey } from "@/lib/api/keys";

export type CreateState = { error?: string; key?: string; name?: string };

/** Returns the new key to the form that asked for it: it is never stored, logged, or put in a URL. */
export async function createApiKey(_: CreateState, form: FormData): Promise<CreateState> {
  const me = await requireAdmin();
  const name = z.string().trim().min(2, "Nama minimal 2 huruf.").max(80, "Nama maksimal 80 huruf.").safeParse(form.get("name"));
  if (!name.success) return { error: name.error.issues[0]!.message };
  const scopes = [...new Set(form.getAll("scopes").map(String))].filter(isScope);
  if (!scopes.length) return { error: "Pilih minimal satu data yang boleh dibaca." };
  const days = { "30": 30, "90": 90, "365": 365, "0": 0 }[String(form.get("days"))];
  if (days === undefined) return { error: "Pilih masa berlaku." };
  const key = newApiKey();
  const { data, error } = await db().from("api_keys").insert({
    name: name.data, key_prefix: key.slice(0, 10), key_hash: await hashApiKey(key), scopes, created_by: me.id,
    expires_at: days ? new Date(Date.now() + days * 86_400_000).toISOString() : null,
  }).select("id").single();
  if (error || !data) return { error: "Gagal menyimpan API key. Coba lagi." };
  await audit("api_key_created", { actor: me, detail: { id: data.id, name: name.data, scopes, days } });
  revalidatePath("/pengaturan/api");
  return { key, name: name.data };
}

export async function revokeApiKey(form: FormData) {
  const me = await requireAdmin();
  const id = z.string().uuid().parse(form.get("id"));
  const { data } = await db().from("api_keys").update({ revoked_at: new Date().toISOString() }).eq("id", id).is("revoked_at", null).select("name").maybeSingle();
  if (data) await audit("api_key_revoked", { actor: me, detail: { id, name: data.name } });
  revalidatePath("/pengaturan/api");
  redirect(`/pengaturan/api?${new URLSearchParams(data ? { ok: `API key ${data.name} dicabut. Sistem yang memakainya langsung ditolak.` } : { err: "API key tidak ditemukan atau sudah dicabut." })}`);
}

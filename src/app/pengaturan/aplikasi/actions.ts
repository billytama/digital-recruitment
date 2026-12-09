"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";
import { parseCsv, toOrsRows } from "@/lib/csv";
import { hashNik, isValidNik, nikLast4 } from "@/lib/nik";

const BASE = "/pengaturan/aplikasi";
function back(q: Record<string, string>): never {
  revalidatePath(BASE);
  redirect(`${BASE}?${new URLSearchParams(q)}`);
}

export async function updateApp(form: FormData) {
  const me = await requireAdmin();
  const parsed = z
    .object({
      slug: z.string().regex(/^[a-z0-9-]+$/),
      name: z.string().trim().min(2).max(60),
      launch_url: z.string().trim().url("URL tidak valid").refine((u) => /^https:\/\//.test(u) || /^http:\/\/localhost/.test(u), "URL harus https://"),
      launch_mode: z.enum(["token", "link"]),
      enabled: z.boolean(),
      ready: z.boolean(),
    })
    .safeParse({ slug: form.get("slug"), name: form.get("name"), launch_url: form.get("launch_url"), launch_mode: form.get("launch_mode"), enabled: form.get("enabled") === "on", ready: form.get("ready") === "on" });
  if (!parsed.success) back({ err: parsed.error.issues[0]!.message });
  const { slug, ...patch } = parsed.data;
  const { error } = await db().from("apps").update(patch).eq("slug", slug);
  if (error) back({ err: "Gagal menyimpan aplikasi." });
  await audit("app_updated", { actor: me, detail: { app: slug, ...patch } });
  back({ ok: `${patch.name} tersimpan.` });
}

const MAX_BYTES = 2 * 1024 * 1024;

export async function importOrs(form: FormData) {
  const me = await requireAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) back({ err: "Pilih file CSV dulu.", tab: "ors" });
  if (file.size > MAX_BYTES) back({ err: "File maksimal 2 MB.", tab: "ors" });

  const { rows, errors } = toOrsRows(parseCsv(await file.text()));
  if (!rows.length) back({ err: errors[0] ?? "Tidak ada baris yang bisa diimpor.", tab: "ors" });

  const now = new Date().toISOString();
  const records = await Promise.all(
    rows.map(async (r) => ({
      ors_user_id: r.ors_user_id,
      username: r.username,
      full_name: r.full_name,
      email: r.email,
      // Same rule as platform users: keep only a hash and the last 4 digits of NIK.
      nik_hash: r.nik && isValidNik(r.nik) ? await hashNik(r.nik) : null,
      nik_last4: r.nik && isValidNik(r.nik) ? nikLast4(r.nik) : null,
      role_label: r.role,
      location: r.location,
      is_active: r.active,
      imported_at: now,
    })),
  );

  const admin = db();
  for (let i = 0; i < records.length; i += 500) {
    const { error } = await admin.from("ors_accounts").upsert(records.slice(i, i + 500), { onConflict: "ors_user_id" });
    if (error) back({ err: `Impor berhenti di baris ${i + 2}: ${error.message}`, tab: "ors" });
  }
  await audit("ors_imported", { actor: me, detail: { rows: records.length, skipped: errors.length, file: file.name } });
  back({ ok: `${records.length} akun ORS diperbarui${errors.length ? `, ${errors.length} baris dilewati (${errors.slice(0, 3).join("; ")})` : ""}.`, tab: "ors" });
}

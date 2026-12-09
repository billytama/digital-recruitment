/** Small RFC 4180 CSV parser (quotes, escaped quotes, CRLF). Detects ; or , as separator. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export const ORS_COLUMNS = ["ors_user_id", "username", "full_name", "email", "nik", "role", "location", "active"] as const;

export type OrsCsvRow = { ors_user_id: string; username: string; full_name: string; email: string | null; nik: string | null; role: string | null; location: string | null; active: boolean };

/** Maps a CSV with a header row to ORS rows. Unknown columns are ignored; ors_user_id, username, full_name are required. */
export function toOrsRows(rows: string[][]): { rows: OrsCsvRow[]; errors: string[] } {
  const [head, ...body] = rows;
  if (!head) return { rows: [], errors: ["File kosong."] };
  const idx = Object.fromEntries(head.map((h, i) => [h.trim().toLowerCase(), i]));
  const missing = ["ors_user_id", "username", "full_name"].filter((c) => idx[c] === undefined);
  if (missing.length) return { rows: [], errors: [`Kolom wajib tidak ada: ${missing.join(", ")}`] };
  const get = (r: string[], c: string) => (idx[c] === undefined ? "" : (r[idx[c]!] ?? "").trim());
  const out: OrsCsvRow[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  body.forEach((r, i) => {
    const id = get(r, "ors_user_id");
    if (!id || !get(r, "username") || !get(r, "full_name")) return void errors.push(`Baris ${i + 2}: ors_user_id, username, full_name wajib diisi`);
    if (seen.has(id)) return void errors.push(`Baris ${i + 2}: ors_user_id ${id} dobel`);
    seen.add(id);
    const active = get(r, "active").toLowerCase();
    out.push({
      ors_user_id: id,
      username: get(r, "username"),
      full_name: get(r, "full_name"),
      email: get(r, "email").toLowerCase() || null,
      nik: get(r, "nik") || null,
      role: get(r, "role") || null,
      location: get(r, "location") || null,
      active: !["0", "false", "no", "tidak", "nonaktif", "inactive"].includes(active),
    });
  });
  return { rows: out, errors };
}

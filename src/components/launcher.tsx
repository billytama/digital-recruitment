"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppGlyph, type GlyphKind } from "@/components/app-glyph";

export type Tile = { key: string; name: string; href: string | null; icon: GlyphKind; badge?: string };

export function Launcher({ tiles }: { tiles: Tile[] }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? tiles.filter((t) => t.name.toLowerCase().includes(s)) : tiles;
  }, [q, tiles]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <section className="mx-auto flex w-full max-w-[640px] flex-1 flex-col items-center justify-center px-6 pb-16">
      <label className="flex w-full max-w-[520px] items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-[0_8px_24px_#0e3b5e14]">
        <span className="text-redup" aria-hidden>⌕</span>
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowDown") setActive((i) => Math.min(i + 1, shown.length - 1));
            if (e.key === "ArrowLeft" || e.key === "ArrowUp") setActive((i) => Math.max(i - 1, 0));
            if (e.key === "Enter" && shown[active]?.href) window.location.href = shown[active].href;
          }}
          placeholder="Cari aplikasi…"
          aria-label="Cari aplikasi"
          className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-redup"
        />
        <kbd className="rounded-md bg-halaman px-2 py-0.5 text-[11px] font-semibold text-redup">Ctrl K</kbd>
      </label>

      <ul className="mt-10 flex flex-wrap justify-center gap-x-10 gap-y-8">
        {shown.map((t, i) => (
          <li key={t.key}>
            <a
              href={t.href ?? undefined}
              aria-disabled={!t.href}
              title={t.href ? undefined : `${t.name} belum siap dibuka`}
              className={`flex w-[104px] flex-col items-center gap-2.5 rounded-2xl p-2 outline-none transition focus-visible:ring-2 focus-visible:ring-biru ${t.href ? "hover:-translate-y-0.5" : "cursor-default opacity-60"} ${q && i === active ? "ring-2 ring-biru" : ""}`}
            >
              <span className="drop-shadow-[0_8px_14px_#0e3b5e33]">
                <AppGlyph kind={t.icon} />
              </span>
              <span className="text-center text-sm font-semibold leading-tight">{t.name}</span>
              {t.badge && <span className="badge -mt-1 bg-tan-muda !px-2 !text-[11px] text-tan-teks">{t.badge}</span>}
            </a>
          </li>
        ))}
      </ul>
      {q && shown.length === 0 && <p className="mt-10 text-sm text-redup">Tidak ada aplikasi bernama “{q}”.</p>}
      {tiles.length === 0 && <p className="mt-10 text-sm text-redup">Belum ada aplikasi yang dibuka untuk kamu. Hubungi Admin platform.</p>}
    </section>
  );
}

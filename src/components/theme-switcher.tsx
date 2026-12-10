"use client";

import { useState } from "react";
import { THEME_COOKIE, type Theme } from "@/lib/theme";

const OPTIONS: { value: Theme; label: string }[] = [
  { value: "light", label: "Terang" },
  { value: "dark", label: "Gelap" },
  { value: "system", label: "Sistem" },
];

function applyTheme(next: Theme) {
  document.documentElement.setAttribute("data-theme", next);
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  window.document.cookie = `${THEME_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function ThemeSwitcher({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useState<Theme>(initial);

  function choose(next: Theme) {
    setTheme(next);
    applyTheme(next);
  }

  return (
    <div className="px-3 py-2">
      <div className="caps mb-2">Tema</div>
      <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-1 rounded-lg bg-netral p-1">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={theme === o.value}
            onClick={() => choose(o.value)}
            className={`rounded-md px-2 py-1.5 text-[13px] font-semibold ${theme === o.value ? "bg-kartu text-teks shadow-sm" : "text-redup hover:text-teks"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

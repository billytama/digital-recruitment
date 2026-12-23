"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Icon = "user" | "role" | "apps" | "api" | "log";
// Same sidebar pattern as Productivity RO and SLA Network: gradient icon tile + label, active item with a colored line.
const COLOR: Record<Icon, [string, string]> = { user: ["#4A9BCB", "#2F78A6"], role: ["#E0A04B", "#B97420"], api: ["#5C7FD6", "#3A58AE"], apps: ["#4FA79A", "#2B7D70"], log: ["#A98BEA", "#7451C9"] };
const ITEMS: { href: string; label: string; sub: string; icon: Icon }[] = [
  { href: "/pengaturan/user", label: "User", sub: "Akun, akses & peran", icon: "user" },
  { href: "/pengaturan/role", label: "Role akses", sub: "Platform, modul & menu", icon: "role" },
  { href: "/pengaturan/aplikasi", label: "Aplikasi", sub: "Tautan & akun ORS", icon: "apps" },
  { href: "/pengaturan/api", label: "Open API", sub: "API key & endpoint", icon: "api" },
  { href: "/pengaturan/log", label: "Log aktivitas", sub: "Login & perubahan akses", icon: "log" },
];

function Glyph({ icon }: { icon: Icon }) {
  const p = { fill: "none", stroke: "#fff", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (icon === "user") return <g {...p}><circle cx="12" cy="9" r="3.2" /><path d="M6 18.5c.8-3 3.2-4.5 6-4.5s5.2 1.5 6 4.5" /></g>;
  if (icon === "apps") return <g {...p}><rect x="5" y="5" width="6" height="6" rx="1.5" /><rect x="13" y="5" width="6" height="6" rx="1.5" /><rect x="5" y="13" width="6" height="6" rx="1.5" /><rect x="13" y="13" width="6" height="6" rx="1.5" /></g>;
  if (icon === "role") return <g {...p}><path d="M12 4.5 18 7v4.5c0 3.8-2.5 6.6-6 8-3.5-1.4-6-4.2-6-8V7z" /><path d="m9.5 12 1.8 1.8 3.2-3.6" /></g>;
  if (icon === "api") return <g {...p}><path d="m9 8-4 4 4 4M15 8l4 4-4 4" /></g>;
  return <g {...p}><path d="M7 4.5h7l3.5 3.5v11.5H7z" /><path d="M10 12h5M10 15.5h5" /></g>;
}

export function SettingsNav() {
  const path = usePathname();
  return ITEMS.map((i) => {
    const on = path.startsWith(i.href);
    const [a, b] = COLOR[i.icon];
    return (
      <Link
        key={i.href}
        href={i.href}
        aria-current={on ? "page" : undefined}
        className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 ${on ? "bg-kartu" : "hover:bg-kartu/60"}`}
        style={on ? { boxShadow: `inset 3px 0 0 ${b}, 0 1px 2px #0e3b5e14` } : undefined}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden className={`shrink-0 ${on ? "" : "opacity-85 grayscale-[35%]"}`}>
          <defs><linearGradient id={`s-${i.icon}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
          <rect width="24" height="24" rx="7" fill={`url(#s-${i.icon})`} />
          <Glyph icon={i.icon} />
        </svg>
        <span className="min-w-0">
          <span className={`block text-sm ${on ? "font-semibold text-teks" : "font-medium text-teks-2"}`}>{i.label}</span>
          <span className="block truncate text-xs text-redup">{i.sub}</span>
        </span>
      </Link>
    );
  });
}

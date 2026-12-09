"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/pengaturan/user", label: "User", sub: "Akun & akses aplikasi" },
  { href: "/pengaturan/aplikasi", label: "Aplikasi", sub: "Tautan & akun ORS" },
  { href: "/pengaturan/log", label: "Log aktivitas", sub: "Login & perubahan akses" },
];

export function SettingsNav() {
  const path = usePathname();
  return ITEMS.map((i) => {
    const on = path.startsWith(i.href);
    return (
      <Link key={i.href} href={i.href} className={`rounded-lg px-3 py-2.5 ${on ? "bg-biru-muda" : "hover:bg-halaman"}`} aria-current={on ? "page" : undefined}>
        <span className={`block text-sm ${on ? "font-semibold text-biru-tegas" : "font-medium"}`}>{i.label}</span>
        <span className="block text-xs text-redup">{i.sub}</span>
      </Link>
    );
  });
}

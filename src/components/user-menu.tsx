import { cookies } from "next/headers";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import type { PlatformUser } from "@/lib/types";
import { ThemeSwitcher } from "./theme-switcher";

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}

export async function UserMenu({ user }: { user: PlatformUser }) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <details className="relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full bg-kartu/80 py-1 pl-1 pr-3 text-[13px] font-semibold shadow-sm">
        <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-tan text-[11px] font-bold text-white">{initials(user.full_name)}</span>
        {user.full_name}
        <span className="text-redup">▾</span>
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-60 rounded-xl border border-garis bg-kartu p-2 shadow-lg">
        <div className="px-3 py-2 text-xs text-redup">{user.email}</div>
        <ThemeSwitcher initial={theme} />
        <div className="my-1 border-t border-garis-baris" />
        <form action="/auth/logout" method="post">
          <button className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-halaman">Keluar</button>
        </form>
      </div>
    </details>
  );
}

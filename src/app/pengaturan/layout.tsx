import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { UserMenu } from "@/components/user-menu";
import { AppGlyph } from "@/components/app-glyph";
import { SettingsNav } from "./nav";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center gap-3 border-b border-garis bg-white px-6 py-3">
        <Link href="/" className="flex items-center gap-3 text-[15px] font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={28} height={28} />
          Digital Recruitment
        </Link>
        <span className="text-[#b4c6d6]">/</span>
        <AppGlyph kind="settings" size={24} />
        <span className="text-[15px] font-semibold">Pengaturan</span>
        <span className="flex-1" />
        <Link href="/" className="rounded-lg bg-halaman px-3 py-1.5 text-[13px] font-medium text-teks-2">⊞ Semua aplikasi</Link>
        <UserMenu user={user} />
      </header>
      <div className="flex flex-1">
        <aside className="flex w-[220px] shrink-0 flex-col gap-1 border-r border-garis bg-white px-3.5 py-5">
          <p className="caps px-1 pb-1">Pengaturan platform</p>
          <SettingsNav />
          <span className="flex-1" />
          <p className="rounded-lg bg-tan-muda px-3 py-2.5 text-xs font-medium text-tan-teks">Hanya Admin platform yang melihat menu ini.</p>
        </aside>
        <main className="min-w-0 flex-1 px-8 py-7">{children}</main>
      </div>
    </div>
  );
}

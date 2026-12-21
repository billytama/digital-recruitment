import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { UserCard } from "@/components/user-menu";
import { AppGlyph } from "@/components/app-glyph";
import { SettingsNav } from "./nav";

// Same layout as Productivity RO and SLA Network: one sidebar with the app, "Semua aplikasi", menu, and user card.
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-[240px] shrink-0 flex-col bg-sidebar px-3.5 py-5 sidebar-strong">
        <Link href="/" className="flex items-center gap-2.5 px-1.5" title="Kembali ke Digital Recruitment">
          <AppGlyph kind="settings" size={32} />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-bold leading-tight">Pengaturan</span>
            <span className="block text-xs text-redup">Digital Recruitment</span>
          </span>
        </Link>
        <Link href="/" className="mt-4 flex h-9 items-center gap-2 rounded-xl border border-garis-2 bg-kartu px-3 text-[13px] font-semibold text-teks hover:border-biru hover:text-biru-tegas" title="Kembali ke launcher Digital Recruitment">
          <span aria-hidden>←</span>
          <span className="flex-1">Semua aplikasi</span>
          <span aria-hidden className="grid grid-cols-2 gap-[2px]">{[0, 1, 2, 3].map((i) => <span key={i} className="h-[5px] w-[5px] rounded-[1.5px] bg-current opacity-60" />)}</span>
        </Link>
        <nav className="mt-2 flex-1 space-y-0.5 overflow-y-auto">
          <p className="caps px-3 pb-1 pt-4">Pengaturan platform</p>
          <SettingsNav />
        </nav>
        <p className="mb-3 rounded-lg bg-tan-muda px-3 py-2.5 text-xs font-medium text-tan-teks">Hanya Admin platform yang melihat menu ini.</p>
        <UserCard user={user} />
      </aside>
      <main className="min-w-0 flex-1 px-8 py-7">{children}</main>
    </div>
  );
}

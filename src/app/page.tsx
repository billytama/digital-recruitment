import { requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { UserMenu } from "@/components/user-menu";
import { Launcher, type Tile } from "@/components/launcher";
import type { App } from "@/lib/types";

const ERRORS: Record<string, string> = {
  no_access: "Kamu belum punya akses ke aplikasi itu.",
  ors_not_linked: "Akun ORS kamu belum ditautkan. Minta Admin platform menautkannya.",
  launch_failed: "Gagal membuka aplikasi. Coba lagi.",
  not_ready: "Aplikasi itu belum siap dibuka.",
  admin_only: "Menu itu hanya untuk Admin platform.",
  sla_inactive: "Akun SLA Network kamu nonaktif. Minta Admin platform mengaktifkan Role SLA di Pengaturan › User.",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;
  const admin = db();
  const { data: rows } = await admin
    .from("user_app_access")
    .select("enabled, apps!inner(*)")
    .eq("user_id", user.id)
    .eq("enabled", true)
    .eq("apps.enabled", true);

  const apps = ((rows ?? []) as unknown as { apps: App }[]).map((r) => r.apps).sort((a, b) => a.sort_order - b.sort_order);
  const tiles: Tile[] = apps.map((a) => ({
    key: a.slug,
    name: a.name,
    href: a.ready !== false ? `/go/${a.slug}` : null,
    icon: a.icon,
    badge: a.ready !== false ? undefined : "Segera",
  }));
  if (user.is_platform_admin) tiles.push({ key: "pengaturan", name: "Pengaturan", href: "/pengaturan/user", icon: "settings", badge: "Admin" });

  return (
    <main className="flex min-h-screen flex-col bg-[linear-gradient(180deg,var(--color-gradien-1),var(--color-gradien-2))]">
      <header className="flex items-center justify-between px-8 py-5">
        <div className="flex items-center gap-3 text-[17px] font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={32} height={32} />
          Digital Recruitment
        </div>
        <UserMenu user={user} />
      </header>
      {error && ERRORS[error] && (
        <p role="alert" className="mx-auto mt-2 rounded-lg bg-kartu px-4 py-2 text-sm font-medium text-bahaya shadow-sm">{ERRORS[error]}</p>
      )}
      <Launcher tiles={tiles} />
      <footer className="pb-6 text-center text-xs text-redup">Digital Recruitment · SIMGROUP</footer>
    </main>
  );
}

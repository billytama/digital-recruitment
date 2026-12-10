import Link from "next/link";

export function Scrim({ closeHref }: { closeHref: string }) {
  return <Link href={closeHref} aria-label="Tutup" className="fixed inset-0 z-30 bg-[#0e3b5e]/35" scroll={false} />;
}

export function Toggle({ on }: { on: boolean }) {
  return (
    <span className={`flex h-[22px] w-[38px] shrink-0 items-center rounded-full p-0.5 transition ${on ? "justify-end bg-biru-tegas" : "justify-start bg-mati"}`}>
      <span className="h-[18px] w-[18px] rounded-full bg-kartu shadow" />
    </span>
  );
}

export function Notice({ ok, err }: { ok?: string; err?: string }) {
  if (err) return <p role="alert" className="rounded-lg bg-bahaya-muda px-3 py-2 text-[13px] font-medium text-bahaya">{err}</p>;
  if (ok) return <p className="rounded-lg bg-sukses-muda px-3 py-2 text-[13px] font-medium text-sukses">{ok}</p>;
  return null;
}

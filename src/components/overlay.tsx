import Link from "next/link";

export function Scrim({ closeHref }: { closeHref: string }) {
  return <Link href={closeHref} aria-label="Tutup" className="fixed inset-0 z-30 bg-[#0e3b5e]/35" scroll={false} />;
}

export function Toggle({ on }: { on: boolean }) {
  return (
    <span className={`flex h-[22px] w-[38px] shrink-0 items-center rounded-full p-0.5 transition ${on ? "justify-end bg-biru-tegas" : "justify-start bg-[#cfdde9]"}`}>
      <span className="h-[18px] w-[18px] rounded-full bg-white shadow" />
    </span>
  );
}

export function Notice({ ok, err }: { ok?: string; err?: string }) {
  if (err) return <p role="alert" className="rounded-lg bg-[#fdecea] px-3 py-2 text-[13px] font-medium text-[#c2412f]">{err}</p>;
  if (ok) return <p className="rounded-lg bg-[#e3f5ec] px-3 py-2 text-[13px] font-medium text-[#1e7f4f]">{ok}</p>;
  return null;
}

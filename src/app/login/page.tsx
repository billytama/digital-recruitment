import { LOGIN_ERROR_TEXT } from "@/lib/login-policy";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const message = error ? (LOGIN_ERROR_TEXT[error] ?? LOGIN_ERROR_TEXT.oauth) : null;
  return (
    <main className="grid min-h-screen place-items-center bg-[linear-gradient(160deg,var(--color-biru-muda),var(--color-tan-muda))] p-6">
      <div className="w-full max-w-[420px] rounded-2xl bg-white p-10 text-center shadow-[0_16px_48px_#0e3b5e26]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" width={48} height={48} className="mx-auto" />
        <h1 className="mt-4 text-2xl font-bold">Digital Recruitment</h1>
        <p className="mt-1 text-sm text-teks-2">Satu login untuk SLA Network, Productivity RO, dan ORS.</p>

        {message && <p role="alert" className="mt-6 rounded-lg bg-[#fdecea] px-4 py-3 text-left text-[13px] font-medium text-[#c2412f]">{message}</p>}

        <a href="/auth/google" className="mt-8 flex w-full items-center justify-center gap-3 rounded-lg border border-[#ccdcea] bg-white px-4 py-3 text-[15px] font-semibold hover:bg-halaman">
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
          </svg>
          Masuk dengan Google
        </a>
        <p className="mt-6 text-xs text-redup">Hanya email yang sudah diundang Admin yang bisa masuk.</p>
      </div>
    </main>
  );
}

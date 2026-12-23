# Digital Recruitment

Platform induk SIM Group: **satu login Google** untuk SLA Network dan Productivity RO, launcher
aplikasi ala Odoo, dan **Pengaturan** (master user, akses aplikasi, tautan akun ORS, log).

- Stack: Next.js 16 (App Router) di **Cloudflare Workers** lewat OpenNext, **Supabase** (Auth Google + Postgres).
- ORS punya DB dan master user sendiri. Platform hanya **menautkan** user ke akun ORS (salinan
  daftar akun ORS diimpor dari CSV). Platform tidak pernah membuat atau mengubah user ORS.
- Peran di dalam tiap aplikasi (Manager, RO, regional, dst.) tetap diatur di aplikasinya.

## Siapa yang bisa login

Akun Google **domain apa pun**, asalkan email-nya sudah diundang Admin di Pengaturan → User dan
tidak dinonaktifkan. Admin pertama masuk lewat `BOOTSTRAP_ADMIN_EMAILS`.

## Struktur

```
src/app/login                 halaman login (tombol Google)
src/app/auth/*                mulai OAuth, callback (cek undangan), logout
src/app/page.tsx              launcher + pencarian (Ctrl K)
src/app/go/[slug]             buka app: kirim token sekali pakai (form POST)
src/app/api/sso/redeem        app menukar token → data user (sekali pakai)
src/app/.well-known/jwks.json kunci publik token
src/app/pengaturan/user       daftar user, detail & akses, tautkan ORS, undang
src/app/pengaturan/aplikasi   URL & mode tiap app, impor akun ORS (CSV)
src/app/pengaturan/log        log aktivitas
supabase/migrations           skema + RLS (semua tabel hanya bisa diakses server)
docs/integrasi-sso.md         cara app lain menerima login dari platform
```

## Yang sudah disiapkan (9 Des 2026)

Semua di akun **digitalrecruitment.simgroup@gmail.com**:

- **Supabase**: org *SIM Digital Recruitment*, project `digital-recruitment` (ap-southeast-1),
  URL `https://tofvkfdkftfyqiunccxd.supabase.co`. Migration sudah dijalankan. Provider Google aktif.
  Redirect URL: `http://localhost:3000/**`, `https://digital-recruitment.*.workers.dev/**`.
- **Google Cloud**: project `digital-recruitment-517207`, OAuth client Web
  "Digital Recruitment (Supabase Auth)" dengan redirect `https://tofvkfdkftfyqiunccxd.supabase.co/auth/v1/callback`.
  Status consent screen: **Testing** (hanya test user, maks. 100). Untuk dibuka ke semua akun Google:
  isi Branding (home page, privacy policy, authorized domain) setelah ada domain produksi, lalu **Publish app**.

## Setup (sekali)

1. **Supabase**: buat project baru (mis. `digital-recruitment`, region ap-southeast-1).
   Jalankan `supabase/migrations/20261209000000_init.sql` di SQL Editor (atau `supabase db push`).
2. **Google Cloud** → APIs & Services → OAuth consent screen (External) → Credentials →
   OAuth client ID (Web). Authorized redirect URI: `https://<project>.supabase.co/auth/v1/callback`.
3. **Supabase → Authentication → Providers → Google**: isi Client ID & Secret, aktifkan.
   **Authentication → URL Configuration**: Site URL = URL platform; Redirect URLs tambahkan
   `http://localhost:3000/auth/callback` dan `https://<domain-platform>/auth/callback`.
   Matikan provider Email (login hanya lewat Google).
4. Kunci token: `npm run keys` → simpan hasilnya sebagai `SSO_PRIVATE_JWK`.
5. Env lokal: salin `.env.example` ke `.env.local` dan `.dev.vars`, isi nilainya.

## Jalankan

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # unit test (token, aturan login, NIK, CSV, format)
npm run typecheck && npm run lint && npm run build
```

## Deploy ke Cloudflare

Deploy otomatis lewat **Workers Builds** (Cloudflare → Workers & Pages → Create → Import a
repository → `billytama/digital-recruitment`):

- Build command: `npx opennextjs-cloudflare build`
- Deploy command: `npx opennextjs-cloudflare deploy`
- Worker: `https://digital-recruitment.digitalrecruitment-simgroup.workers.dev`
  (akun Cloudflare digitalrecruitment.simgroup@gmail.com). `SITE_URL` & `BOOTSTRAP_ADMIN_EMAILS`
  ada di `wrangler.jsonc`.
- Secrets (Settings → Variables and Secrets, tipe Secret): `SUPABASE_SECRET_KEY`, `SSO_PRIVATE_JWK`.

URL & publishable key Supabase ada di `.env.production` (ikut ter-build) dan `wrangler.jsonc`.
Setiap push ke `main` langsung build & deploy.

## Keamanan singkat

- Semua tabel RLS aktif **tanpa policy**: browser tidak bisa baca/tulis apa pun langsung;
  server memakai service-role key setelah mengecek user (`src/lib/auth.ts`).
- Setiap request mengecek sesi ke Supabase (`getUser`), jadi **Paksa logout** dan
  **Nonaktifkan** langsung berlaku.
- NIK tidak disimpan utuh: hanya hash SHA-256 (untuk mencocokkan akun ORS) + 4 digit akhir.
- Launch token: ES256, 60 detik, sekali pakai (`launch_tokens` + `redeem_launch_token`),
  dikirim lewat form POST dengan CSP ketat, tidak lewat URL.

## Open API

`/api/v1/*` (hanya baca) untuk sistem luar. API key dan scope dibuat Admin di **Pengaturan → Open API**; yang disimpan
hanya hash-nya. Spesifikasi: `/api/openapi.json`, dibuat dari `src/lib/api/spec.ts` (satu sumber untuk rute, spec, dan halaman).

- Data Productivity RO diambil dari `/api/internal/v1/*` di app itu dengan token layanan ES256 60 detik (`aud: productivity-ro-api`).
- Data SLA dibaca lewat `SLA_SUPABASE_SECRET_KEY`; butuh izin `select` untuk `service_role` di database SLA.
- Tabel: `supabase/migrations/20261223000000_api_keys.sql`.

## Role

Role dibuat di tiap modul. Platform membaca daftar role langsung dari modulnya dan menyimpan siapa mendapat role apa
(`user_app_access.role`). Ringkasannya di **Pengaturan → Role akses**.

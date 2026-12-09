# Integrasi SSO untuk aplikasi (SLA Network, Productivity RO, dll.)

Digital Recruitment adalah tempat login. Aplikasi lain **tidak punya halaman login sendiri**
untuk user platform; mereka menerima token sekali pakai dari launcher.

## Alurnya

1. User klik ikon app di launcher → `GET /go/<slug>`.
2. Platform cek: user aktif, akses app dinyalakan, app aktif. Untuk app dengan akun terpisah
   (ORS), akun ORS user harus sudah ditautkan.
3. Platform membuat **launch token** (JWT ES256, berlaku 60 detik, sekali pakai) dan browser
   mengirimnya dengan **form POST** ke `launch_url` app (field `token`). Token tidak pernah
   ada di URL.
4. App memanggil `POST {PLATFORM}/api/sso/redeem` dari server-nya dengan `{"token": "...", "app": "<slug app sendiri>"}`.
   Token untuk app lain ditolak.
   - `200` → `{ app, sub, email, name, ors_user_id }`. Token sekarang sudah terpakai.
   - `401` → token salah, kedaluwarsa, atau sudah dipakai. Arahkan user kembali ke launcher.
   - `403` → user sudah dinonaktifkan.
5. App membuat sesinya sendiri (cookie app) untuk `sub` / `email` tersebut, lalu redirect ke
   halaman utamanya.

`/api/sso/redeem` adalah sumber kebenaran: selalu panggil endpoint ini, jangan hanya cek tanda
tangan. Kunci publik ada di `{PLATFORM}/.well-known/jwks.json` kalau app mau verifikasi
offline juga (misalnya untuk menolak token rusak sebelum memanggil platform).

## Isi token

| klaim | arti |
|---|---|
| `iss` | URL platform (`NEXT_PUBLIC_SITE_URL`) |
| `aud` | slug app, mis. `productivity-ro`. Dicek platform terhadap `app` yang dikirim saat redeem |
| `sub` | ID user platform (UUID). Pakai ini sebagai kunci user di DB app |
| `email`, `name` | dari master user platform |
| `ors_user_id` | hanya untuk app dengan akun terpisah (ORS) |
| `jti` | ID token, sekali pakai |
| `exp` | `iat` + 60 detik |

## Contoh penerima (Next.js route handler di app)

```ts
// app/sso/callback/route.ts di aplikasi tujuan
export async function POST(req: Request) {
  const form = await req.formData();
  const token = String(form.get("token") ?? "");
  const res = await fetch(`${process.env.PLATFORM_URL}/api/sso/redeem`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, app: "productivity-ro" }),
  });
  if (!res.ok) return Response.redirect(`${process.env.PLATFORM_URL}/?error=launch_failed`, 303);
  const user = await res.json();
  // TODO: cari/buat user lokal berdasarkan user.sub, set cookie sesi app.
  return Response.redirect(new URL("/", req.url), 303);
}
```

Catatan: route ini menerima POST lintas-domain dari halaman platform. Jangan pasang proteksi
CSRF yang menolak origin platform di route ini saja; tokennya sendiri yang jadi buktinya.

## ORS

ORS punya DB dan master user sendiri, dan DB-nya dikelola vendor. Selama ORS belum bisa
menerima token, app ORS di-set `launch_mode = link`: launcher hanya membuka URL ORS dan user
login di ORS seperti biasa. Tautan akun ORS tetap disimpan, jadi begitu vendor siap, cukup
ubah ke `token` di Pengaturan → Aplikasi dan ORS menerima `ors_user_id` di token.

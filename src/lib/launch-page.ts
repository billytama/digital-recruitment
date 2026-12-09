export const LAUNCH_SCRIPT = `document.getElementById("f").submit();`;

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** The "Mengalihkan…" page: auto-submits the token to the app, with a button if JS is off. */
export function launchPage({ appName, action, token }: { appName: string; action: string; token: string }) {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Membuka ${esc(appName)}…</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:"Avenir Next",system-ui,sans-serif;background:linear-gradient(160deg,#E4F0F7,#F6EDE4);color:#0E3B5E}
.c{text-align:center}.s{width:36px;height:36px;margin:0 auto 18px;border:3px solid #CFE2EF;border-top-color:#2F78A6;border-radius:50%;animation:r .8s linear infinite}
@keyframes r{to{transform:rotate(360deg)}}p{color:#3A5874;font-size:14px}button{margin-top:12px;font:inherit;padding:10px 16px;border:0;border-radius:8px;background:#2F78A6;color:#fff}</style></head>
<body><div class="c"><div class="s"></div><h1 style="font-size:20px;margin:0 0 6px">Membuka ${esc(appName)}…</h1><p>Kamu tidak perlu login lagi.</p>
<form id="f" method="post" action="${esc(action)}"><input type="hidden" name="token" value="${esc(token)}"><noscript><button type="submit">Lanjutkan</button></noscript></form></div>
<script>${LAUNCH_SCRIPT}</script></body></html>`;
}

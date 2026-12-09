const GRAD: Record<string, [string, string]> = {
  sla: ["#4A9BCB", "#2F78A6"],
  productivity: ["#DDB592", "#B8875F"],
  ors: ["#2A5C85", "#0E3B5E"],
  qa: ["#4FA79A", "#2B7D70"],
  settings: ["#9AAFC1", "#627C93"],
};

export type GlyphKind = keyof typeof GRAD;

/** App icon tile (88px in the launcher, smaller elsewhere). Drawn in SVG, no image files. */
export function AppGlyph({ kind, size = 88, dashed = false }: { kind: GlyphKind; size?: number; dashed?: boolean }) {
  const [a, b] = GRAD[kind];
  const id = `g-${kind}`;
  if (dashed) {
    return (
      <svg width={size} height={size} viewBox="0 0 88 88" aria-hidden>
        <rect x="2" y="2" width="84" height="84" rx="20" fill="#fff" stroke="#9AB0C4" strokeWidth="4" strokeDasharray="10 7" />
        <text x="44" y="56" textAnchor="middle" fontSize="34" fontWeight="700" fill="#9AB0C4">O</text>
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 88 88" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="88" height="88" rx="22" fill={`url(#${id})`} />
      {kind === "sla" && (
        <g fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round">
          <circle cx="44" cy="44" r="22" />
          <path d="M44 31v14l9 6" />
        </g>
      )}
      {kind === "productivity" && (
        <g fill="#fff">
          <rect x="24" y="48" width="10" height="16" rx="3" />
          <rect x="39" y="38" width="10" height="26" rx="3" />
          <rect x="54" y="26" width="10" height="38" rx="3" />
        </g>
      )}
      {kind === "ors" && (
        <g fill="#fff">
          <circle cx="38" cy="34" r="9" />
          <rect x="22" y="47" width="32" height="17" rx="8.5" />
          <circle cx="58" cy="38" r="6.5" opacity=".6" />
          <rect x="50" y="49" width="20" height="13" rx="6.5" opacity=".6" />
        </g>
      )}
      {kind === "qa" && (
        <g>
          <rect x="26" y="20" width="36" height="48" rx="6" fill="#fff" />
          <rect x="35" y="16" width="18" height="9" rx="3" fill="#fff" stroke="#2B7D70" strokeWidth="2.5" />
          <path d="M33 47l7 7 15-16" fill="none" stroke="#2B7D70" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {kind === "settings" && (
        <g fill="#fff">
          <rect x="22" y="29" width="44" height="4" rx="2" />
          <rect x="22" y="42" width="44" height="4" rx="2" />
          <rect x="22" y="55" width="44" height="4" rx="2" />
          <circle cx="35" cy="31" r="6" />
          <circle cx="55" cy="44" r="6" />
          <circle cx="41" cy="57" r="6" />
        </g>
      )}
    </svg>
  );
}

const MINI: Record<string, { letter: string; kind: GlyphKind }> = {
  "sla-network": { letter: "S", kind: "sla" },
  "productivity-ro": { letter: "P", kind: "productivity" },
  ors: { letter: "O", kind: "ors" },
  "qa-recruitment": { letter: "Q", kind: "qa" },
};

/** 26px letter chip used in tables. Dashed = ORS access on but no linked ORS account yet. */
export function AppChip({ slug, icon, dashed = false, title }: { slug: string; icon: GlyphKind; dashed?: boolean; title?: string }) {
  const letter = MINI[slug]?.letter ?? slug[0]?.toUpperCase();
  const [a, b] = GRAD[icon] ?? GRAD.sla;
  return (
    <span
      title={title}
      className="inline-grid h-[26px] w-[26px] place-items-center rounded-md text-[11px] font-bold"
      style={dashed ? { border: "1.2px dashed #9AB0C4", color: "#9AB0C4", background: "#fff" } : { background: `linear-gradient(${a}, ${b})`, color: "#fff" }}
    >
      {letter}
    </span>
  );
}

/** Símbolo da marca (docs/design/assets). Não recolorir fora dos tokens. */
export function Logo({ showName = true, onDark = false }: { showName?: boolean; onDark?: boolean }) {
  // Sobre o fundo escuro do menu, o anel e a haste ficam claros.
  const ink = onDark ? "var(--on-brand-deep)" : "var(--brand)";
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 64 64" className="size-9" fill="none" role="img" aria-label="Aurevo">
        <g transform="translate(2.5 -4)">
          <circle cx="26" cy="36" r="15" stroke={ink} strokeWidth="7" />
          <path d="M48 21v30" stroke={ink} strokeWidth="7" strokeLinecap="round" />
          <circle cx="26" cy="36" r="5.5" fill="var(--aura)" />
        </g>
      </svg>
      {showName && (
        <span aria-hidden className="font-display text-2xl font-semibold">
          Aurevo
        </span>
      )}
    </span>
  );
}

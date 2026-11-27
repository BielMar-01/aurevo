/** Símbolo da marca (docs/design/assets). Não recolorir fora dos tokens. */
export function Logo({ showName = true }: { showName?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 64 64" className="size-9" fill="none" role="img" aria-label="Aurevo">
        <g transform="translate(2.5 -4)">
          <circle cx="26" cy="36" r="15" stroke="var(--brand)" strokeWidth="7" />
          <path d="M48 21v30" stroke="var(--brand)" strokeWidth="7" strokeLinecap="round" />
          <circle cx="26" cy="36" r="5.5" fill="var(--aura)" />
        </g>
      </svg>
      {showName && (
        <span aria-hidden className="font-display text-2xl font-extrabold">
          Aurevo
        </span>
      )}
    </span>
  );
}

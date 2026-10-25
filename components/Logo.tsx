/* ---------- The Life Manager logo: the app icon's leaf mark, with the name beside it ---------- */

/** The leaf mark on its green tile (the same design as the app icon). */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="lm-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f7a5b" />
          <stop offset="1" stopColor="#5cc49a" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill="url(#lm-tile)" />
      {/* leaf, its midrib and a short stem */}
      <path d="M29.5 8.5C18 9.3 10.6 16.6 11.3 29.2 23.6 29.6 30.8 22 29.5 8.5Z" fill="#fff" />
      <path d="M12.4 28.1 26.6 12.6" stroke="#3a8f6c" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8.6 31.6 12.6 27.8" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Mark + name. `compact` shows the mark alone (collapsed sidebar). */
export function Logo({ size = 30, compact }: { size?: number; compact?: boolean }) {
  return (
    <span className="logo-lockup" role="img" aria-label="Life Manager">
      <LogoMark size={size} />
      {compact ? null : (
        <span className="logo-word" aria-hidden="true" style={{ fontSize: size * 0.62 }}>
          <b>Life</b> Manager
        </span>
      )}
    </span>
  );
}

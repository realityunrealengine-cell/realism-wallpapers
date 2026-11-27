export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="rwg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c4b5fd" />
          <stop offset="0.55" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#5b21b6" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#rwg)" />
      <path d="M12 44 L26 28 L34 37 L41 30 L52 44 Z" fill="#0c0c12" opacity="0.85" />
      <circle cx="44" cy="20" r="6" fill="#fff" opacity="0.92" />
    </svg>
  );
}

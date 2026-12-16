type MarkProps = { className?: string; title?: string };

/** The Tiffin mark: three stacked brick tiers, blue with two studs on top. */
export function Mark({ className, title }: MarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <rect x="17" y="7" width="10" height="8" rx="2.5" fill="#2a62e0" />
      <rect x="37" y="7" width="10" height="8" rx="2.5" fill="#2a62e0" />
      <rect x="17" y="7" width="10" height="6" rx="2.5" fill="#5b97ff" />
      <rect x="37" y="7" width="10" height="6" rx="2.5" fill="#5b97ff" />
      <rect x="8" y="13" width="48" height="14" rx="3" fill="#2a62e0" />
      <rect x="8" y="13" width="48" height="11" rx="3" fill="#5b97ff" />
      <rect x="8" y="29" width="48" height="14" rx="3" fill="#e9a93a" />
      <rect x="8" y="29" width="48" height="11" rx="3" fill="#ffd16b" />
      <rect x="8" y="45" width="48" height="14" rx="3" fill="#e04a5a" />
      <rect x="8" y="45" width="48" height="11" rx="3" fill="#ff6b77" />
    </svg>
  );
}

/** Mark plus the wordmark, set in the brand heading face (Bungee). */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[0.32em] leading-none text-ink ${className}`}>
      <Mark className="block h-[1.2em] w-auto flex-none" />
      {/* Bungee is all caps with tall caps; a small nudge centres it on the mark */}
      <span className="block translate-y-[0.04em] font-[family-name:var(--font-heading)] text-[0.9em] tracking-[0.01em]">
        tiffin
      </span>
    </span>
  );
}

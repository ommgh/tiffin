"use client";

import { THEME_KEY } from "@/lib/theme";
import { cn } from "@/lib/utils";

/**
 * Light and dark switch. The icon is picked with CSS from <html data-theme>, so the server render
 * and the first client render match and nothing flickers.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const toggle = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme !== "dark";
    if (dark) root.dataset.theme = "dark";
    else delete root.dataset.theme;
    try {
      localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
    } catch {
      /* private mode: the switch still works for this page */
    }
  };
  return (
    <button
      type="button"
      onClick={toggle}
      className={cn("tf-btn tf-btn--ghost tf-btn--sm size-10 !px-0", className)}
      aria-label="Switch light or dark mode"
      title="Switch light or dark mode"
    >
      <SunStud className="size-[22px] dark:hidden" />
      <MoonBrick className="hidden size-[22px] dark:block" />
    </button>
  );
}

/** Light mode: a lemon stud with little brick rays. */
function SunStud({ className }: { className?: string }) {
  const rays = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      {rays.map((a) => (
        <rect
          key={a}
          x="10.6"
          y="0.8"
          width="2.8"
          height="4.2"
          rx="0.9"
          fill="var(--brick-yellow-deep)"
          transform={`rotate(${a} 12 12)`}
        />
      ))}
      <circle cx="12" cy="12.6" r="5.6" fill="var(--brick-yellow-deep)" />
      <circle cx="12" cy="12" r="5.6" fill="var(--brick-yellow)" />
      <ellipse cx="10.4" cy="10.3" rx="1.8" ry="1.1" fill="#fff" opacity="0.55" />
    </svg>
  );
}

/** Dark mode: a sky-blue moon with two stud stars. */
function MoonBrick({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M15.5 3.2a8.6 8.6 0 1 0 5.3 13.6A7 7 0 0 1 15.5 3.2Z" fill="var(--brick-blue-deep)" transform="translate(0 0.7)" />
      <path d="M15.5 3.2a8.6 8.6 0 1 0 5.3 13.6A7 7 0 0 1 15.5 3.2Z" fill="var(--brick-blue)" />
      <circle cx="19" cy="5" r="1.5" fill="var(--brick-yellow)" />
      <circle cx="21.2" cy="10" r="1" fill="var(--brick-yellow)" />
    </svg>
  );
}

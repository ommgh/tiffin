import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Stud({ className }: { className?: string }) {
  return <i className={cn("tf-stud", className)} aria-hidden />;
}

export function Studs({ n, className, label }: { n: number; className?: string; label?: string }) {
  return (
    <span className={cn("tf-studs", className)} aria-label={`${n} studs${label ? ` ${label}` : ""}`}>
      <Stud />
      <span className="tf-num">{n.toLocaleString("en-IN")}</span>
    </span>
  );
}

export function ModeChip({ mode }: { mode: "solo" | "duo" | "group" }) {
  return <span className={`tf-chip tf-chip--${mode}`}>{mode}</span>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="tf-eyebrow">{children}</span>;
}

export function BackLink({ href = "/play", label = "Back" }: { href?: string; label?: string }) {
  return (
    <Link href={href} className="tf-btn tf-btn--ghost tf-btn--sm min-h-11 !px-3" aria-label={label}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="sr-only sm:not-sr-only">{label}</span>
    </Link>
  );
}

/** Ten-cell stud progress toward a goal. */
export function Progress({ value, max }: { value: number; max: number }) {
  const on = Math.max(0, Math.min(10, Math.floor((value / Math.max(1, max)) * 10)));
  return (
    <div className="tf-progress" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)}>
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i} className={i < on ? "is-on" : undefined} />
      ))}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-sunken", className)} />;
}

export function formatLeft(ms: number) {
  if (ms <= 0) return "0m";
  const m = Math.ceil(ms / 60000);
  const h = Math.floor(m / 60);
  return h ? `${h}h ${m % 60}m` : `${m}m`;
}

export function formatClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

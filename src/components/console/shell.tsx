"use client";

import {
  Gamepad2,
  Gift,
  LayoutDashboard,
  QrCode,
  Receipt,
  Settings,
  Ticket,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { authClient } from "@/lib/auth-client";
import { serverMode } from "@/lib/backend";
import { useConsoleVenue, useVenueConfig, useVenueSaveError } from "@/lib/play/venue-config";
import { cn } from "@/lib/utils";

import { ConsoleGate } from "./gate";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/console", label: "Overview", icon: LayoutDashboard },
  { href: "/console/redeem", label: "Redeem", icon: Ticket },
  { href: "/console/bills", label: "Spend card", icon: Receipt },
  { href: "/console/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/console/games", label: "Games", icon: Gamepad2 },
  { href: "/console/rewards", label: "Rewards", icon: Gift },
  { href: "/console/tables", label: "Tables & QR", icon: QrCode },
  { href: "/console/settings", label: "Settings", icon: Settings },
];

/** The cafe console frame: a side rail on wide screens, a scrolling tab row on phones. */
export function ConsoleShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path.startsWith("/console/login") || path.startsWith("/console/signup")) return <>{children}</>;
  return <Frame>{children}</Frame>;
}

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const cfg = useVenueConfig();
  const saveError = useVenueSaveError();
  const { ready } = useConsoleVenue();
  const active = (href: string) =>
    href === "/console" ? path === href : path.startsWith(href);

  return (
    <div className="tf-console flex min-h-dvh flex-col bg-ground md:flex-row">
      <aside className="tf-console-chrome sticky top-0 z-30 flex flex-col border-line bg-surface/90 backdrop-blur md:h-dvh md:w-60 md:flex-none md:border-r">
        <div className="flex items-center justify-between gap-2 px-4 py-3 md:flex-col md:items-start md:gap-3 md:px-5 md:py-5">
          <Link
            href="/console"
            className="flex items-center gap-2 text-[20px]"
            aria-label="Console home"
          >
            <Logo />
            <span className="rounded-[4px] bg-sunken px-1.5 py-0.5 text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
              Console
            </span>
          </Link>
          <div className="min-w-0 md:w-full">
            <p className="hidden text-xs text-muted-foreground md:block">
              Your cafe
            </p>
            <p className="truncate text-sm font-semibold">{ready ? cfg.name : "\u00a0"}</p>
          </div>
        </div>
        <nav
          className="flex gap-1 overflow-x-auto px-3 pb-2 md:flex-col md:overflow-visible md:px-3 md:pb-0"
          aria-label="Console"
        >
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className={cn(
                "flex flex-none items-center gap-2.5 rounded-[6px] px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
                active(href)
                  ? "bg-tint-blue text-ink"
                  : "text-muted-foreground hover:bg-sunken hover:text-ink",
              )}
            >
              <Icon
                className={cn("size-4", active(href) && "text-action")}
                strokeWidth={2.2}
              />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden items-center justify-between gap-2 border-t border-line px-4 py-3 md:flex">
          {serverMode ? (
            <button
              type="button"
              className="text-sm font-medium text-muted-foreground hover:text-ink"
              onClick={async () => {
                await authClient.signOut();
                router.replace("/console/login");
              }}
            >
              Sign out
            </button>
          ) : (
            <Link
              href="/play"
              className="text-sm font-medium text-muted-foreground hover:text-ink"
            >
              Open player app
            </Link>
          )}
          <ThemeToggle />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {!serverMode && (
          <p className="tf-console-chrome border-b border-line bg-tint-yellow/60 px-5 py-2 text-[13px] leading-5 text-ink">
            Demo console. Changes save on this device and the demo table uses them
            right away. Guests&apos; phones and live numbers connect once accounts
            and the database are in.
          </p>
        )}
        {saveError && (
          <p className="tf-console-chrome border-b border-line bg-tint-coral px-5 py-2 text-[13px] leading-5 text-ink" role="alert">
            Your last change didn&apos;t save: {saveError}
          </p>
        )}
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-6 md:px-8 md:py-8">
          {serverMode ? <ConsoleGate>{children}</ConsoleGate> : children}
        </main>
      </div>
    </div>
  );
}

/** Page title row: a Bungee headline (the console's one brand accent) and an optional action. */
export function PageHead({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-[28px] leading-tight">{title}</h1>
        {body && (
          <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
            {body}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

export function Panel({
  title,
  body,
  children,
  className,
}: {
  title?: string;
  body?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-[10px] bg-surface p-5 ring-1 ring-line",
        className,
      )}
    >
      {title && (
        <h2 className="text-base font-semibold tracking-[-0.01em]">{title}</h2>
      )}
      {body && <p className="mt-0.5 text-sm text-muted-foreground">{body}</p>}
      <div className={cn(title || body ? "mt-4" : undefined)}>{children}</div>
    </section>
  );
}

/** A small on/off switch. */
export function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn(
        "relative h-6 w-11 flex-none rounded-full transition-colors",
        on ? "bg-action" : "bg-sunken ring-1 ring-line",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-[left]",
          on ? "left-[22px]" : "left-0.5",
        )}
      />
    </button>
  );
}

/** A labelled whole-number field. */
export function NumberField({
  label,
  hint,
  value,
  onChange,
  min,
  max,
  suffix,
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  suffix?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <span className="relative">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={Number.isFinite(value) ? value : ""}
          onChange={(e) =>
            onChange(e.target.value === "" ? NaN : Number(e.target.value))
          }
          className="tf-field tf-num pr-14"
        />
        {suffix && (
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
            {suffix}
          </span>
        )}
      </span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function SavedNote({ show }: { show: boolean }) {
  return (
    <span
      aria-live="polite"
      className={cn(
        "text-sm font-medium text-positive transition-opacity",
        show ? "opacity-100" : "opacity-0",
      )}
    >
      Saved
    </span>
  );
}

/** A short-lived "Saved" flag: flash() turns it on, and it turns itself off after a moment. */
export function useFlash(ms = 1800) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [on, ms]);
  return { on, flash: () => setOn(true) };
}

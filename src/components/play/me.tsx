"use client";

import { useState } from "react";

import { gameById } from "@/lib/games";
import { isoWeek, streakOf, TIERS, tierFor } from "@/lib/play/economy";
import { endVisit, resetAll, setName, setSetting, useNow, usePlayer, activeVisit } from "@/lib/play/store";
import { serverMode } from "@/lib/backend";
import { DEMO_VENUE, venueById } from "@/lib/play/venues";

import { BackLink, Eyebrow, Skeleton, Studs } from "./ui";

export function Me() {
  const p = usePlayer();
  const now = useNow(60_000);
  const [confirmReset, setConfirmReset] = useState(false);
  if (!p || !now)
    return (
      <main className="tf-page flex flex-col gap-4">
        <Skeleton className="h-11 w-24" />
        <Skeleton className="h-48" />
      </main>
    );
  const visit = activeVisit(p, now);
  // the cafe you're at, or the one you visit most
  const homeId =
    visit?.venueId ?? Object.entries(p.venues).sort((a, b) => b[1].visits - a[1].visits)[0]?.[0] ?? DEMO_VENUE.id;
  const home = venueById(homeId) ?? DEMO_VENUE;
  const stats = p.venues[home.id];
  const visits = stats?.visits ?? 0;
  const { tier, next } = tierFor(visits);
  const streak = streakOf(stats?.weeks ?? [], isoWeek(now));

  return (
    <main className="tf-page flex flex-col gap-5">
      <header className="flex items-center justify-between">
        <BackLink />
        <Studs n={stats?.studs ?? 0} />
      </header>

      <section className="tf-card flex flex-col gap-3 p-5">
        <Eyebrow>Your name at the table</Eyebrow>
        <input
          defaultValue={p.name}
          onBlur={(e) => void setName(e.target.value)}
          placeholder="Pick a display name"
          maxLength={24}
          className="h-12 rounded-[4px] bg-sunken px-3 text-lg font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Display name"
        />
        <p className="text-xs leading-5 text-muted-foreground">
          {!serverMode
            ? "You're playing as a guest, so your studs live on this phone. Sign up with your phone number or Google is coming soon and will keep them safe."
            : p.account && !p.account.isGuest
              ? `Signed in as ${p.account.email}. Your studs are saved to your account.`
              : "You're playing as a guest. Your studs are saved for this phone. Signing in with your phone number or Google is coming soon and will keep them on any phone."}
        </p>
      </section>

      <section className="tf-card flex flex-col gap-4 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold tracking-[-0.02em]">{home.name}</h2>
          <span className="text-sm text-muted-foreground tf-num">
            {visits} {visits === 1 ? "visit" : "visits"}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {TIERS.map((t) => (
            <div key={t.name} className={`rounded-[6px] p-3 text-center ${visits >= t.visits ? "bg-tint-yellow" : "bg-sunken"}`}>
              <p className="text-sm font-semibold">{t.name}</p>
              <p className="text-xs text-muted-foreground tf-num">{t.visits} visits</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {tier ? `You're a ${tier.name}. ` : ""}
          {next ? `${next.visits - visits} more ${next.visits - visits === 1 ? "visit" : "visits"} to ${next.name}.` : "Top tier. The staff should know your order by now."}
        </p>
        <div>
          <div className="flex items-baseline justify-between">
            <p className="font-semibold">Weekly streak</p>
            <p className="text-sm text-muted-foreground tf-num">
              {streak.streak} {streak.streak === 1 ? "week" : "weeks"}, {streak.freezesLeft} freezes left
            </p>
          </div>
          <div className="mt-2 grid grid-cols-8 gap-1">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className={`tf-streak__tier ${i < streak.streak ? "is-on" : ""}`} />
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Visit once a week. 4 weeks earns 50 studs, 8 weeks earns 150.</p>
        </div>
      </section>

      {p.runs.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold tracking-[-0.02em]">Recent games</h2>
          <ul className="tf-card divide-y divide-line px-4">
            {p.runs.slice(0, 8).map((r) => (
              <li key={r.id} className="flex items-center justify-between py-3 text-sm">
                <span>
                  {gameById(r.game)?.name ?? r.game}
                  {r.best && <span className="ml-2 text-xs font-semibold text-muted-foreground">Best</span>}
                </span>
                <span className="tf-num">
                  {r.score}
                  {r.studs > 0 && <span className="ml-3 font-semibold">+{r.studs}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="tf-card flex flex-col divide-y divide-line px-4">
        <Toggle label="Sound" on={p.settings.sound} set={(v) => setSetting("sound", v)} />
        <Toggle label="Less motion" on={p.settings.reducedMotion} set={(v) => setSetting("reducedMotion", v)} />
      </section>

      <section className="flex flex-col gap-2">
        {visit && (
          <button type="button" className="tf-btn tf-btn--ghost" onClick={() => void endVisit()}>
            Leave the table
          </button>
        )}
        {confirmReset ? (
          <button
            type="button"
            className="tf-btn tf-btn--coral"
            onClick={() => {
              void resetAll();
              setConfirmReset(false);
            }}
          >
            {serverMode
              ? p.account && !p.account.isGuest
                ? "Yes, sign out on this phone"
                : "Yes, start over as a new guest"
              : "Yes, clear everything on this phone"}
          </button>
        ) : (
          <button type="button" className="text-sm font-semibold text-muted-foreground" onClick={() => setConfirmReset(true)}>
            Clear my guest data
          </button>
        )}
      </section>
    </main>
  );
}

function Toggle({ label, on, set }: { label: string; on: boolean; set(v: boolean): void }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3">
      <span className="font-semibold">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => set(!on)}
        className={`relative h-8 w-14 rounded-[6px] transition-colors ${on ? "bg-action" : "bg-sunken"}`}
      >
        <span className={`absolute top-1 h-6 w-6 rounded-[4px] bg-surface shadow-[inset_0_-2px_0_0_var(--line)] transition-all ${on ? "left-7" : "left-1"}`} />
      </button>
    </label>
  );
}

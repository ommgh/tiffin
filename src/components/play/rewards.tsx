"use client";

import { useEffect, useState } from "react";

import { BrickScene } from "@/components/bricks/brick-scene";
import { getSound } from "@/games/core/sound";
import { cancelRedemption, confirmRedemption, activeVisit, redeem, tidy, useNow, usePlayer, type Redemption } from "@/lib/play/store";
import { serverMode } from "@/lib/backend";
import { DEMO_VENUE, venueById, type Reward } from "@/lib/play/venues";

import { GoogleButton } from "./me";
import { SpendCard } from "./spend-card";
import { BackLink, Eyebrow, formatClock, Progress, Skeleton, Studs } from "./ui";

const nowMs = () => Date.now();

export function Rewards() {
  const p = usePlayer();
  const now = useNow(1000);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (now) tidy(now);
  }, [now]);

  if (!p || !now)
    return (
      <main className="tf-page flex flex-col gap-4">
        <Skeleton className="h-11 w-24" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </main>
    );

  const visit = activeVisit(p, now);
  const venue = venueById(visit?.venueId) ?? DEMO_VENUE;
  const studs = p.venues[venue.id]?.studs ?? 0;
  const open = p.redemptions.find((r) => r.status === "active" && r.venueId === venue.id && r.expiresAt > now);
  const history = p.ledger.filter((l) => l.venueId === venue.id).slice(0, 8);
  // real cafes ask guests to sign in before a treat, so one person can't swap from many fresh guests
  const mustSignIn = serverMode && p.account?.isGuest === true && p.venueInfo?.[venue.id]?.needsSignIn === true;

  const onRedeem = async (r: Reward) => {
    const res = await redeem(venue.id, r.id, nowMs());
    if (res.ok) {
      setError(null);
      getSound().play("reward-redeem");
    } else setError(res.reason);
  };

  return (
    <main className="tf-page flex flex-col gap-5">
      <header className="flex items-center justify-between">
        <BackLink />
        <Studs n={studs} label={`at ${venue.name}`} />
      </header>
      <div>
        <Eyebrow>{venue.name}</Eyebrow>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">Swap studs for treats</h1>
        <p className="mt-1 text-sm text-muted-foreground">Studs stay at this cafe. Pick a treat, then show the code at the counter.</p>
      </div>

      {open && <OpenCode r={open} now={now} demo={!serverMode || p.venueInfo?.[open.venueId]?.demo === true} />}
      {mustSignIn && !open && (
        <section className="tf-card flex flex-col gap-3 p-5">
          <h2 className="text-lg font-semibold tracking-[-0.02em]">Sign in to swap studs</h2>
          <p className="text-sm leading-5 text-muted-foreground">
            Your studs move to your account and stay yours on any phone. Playing stays free without signing in.
          </p>
          {p.account?.google ? <GoogleButton /> : <p className="text-sm">Sign-in isn&apos;t switched on yet. Ask the staff.</p>}
        </section>
      )}
      {error && !mustSignIn && <p className="rounded-md bg-tint-coral p-3 text-sm font-semibold">{error}</p>}

      <ul className="flex flex-col gap-3">
        {[...venue.rewards]
          .sort((a, b) => a.cost - b.cost)
          .map((r) => {
            const can = studs >= r.cost && !open && !mustSignIn;
            return (
              <li key={r.id} className="tf-card flex items-center gap-4 p-4">
                <BrickScene className="h-14 w-16 shrink-0" camera={{ scale: 18 }} bricks={[{ w: 2, d: 2, tone: r.tone }]} shadow={false} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold tracking-[-0.01em]">{r.name}</p>
                  <p className="text-xs text-muted-foreground">{r.note}</p>
                  <div className="mt-2">
                    <Progress value={studs} max={r.cost} />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!can}
                  onClick={() => onRedeem(r)}
                  className={`tf-btn tf-btn--sm min-h-11 shrink-0 ${can ? "tf-btn--yellow" : "tf-btn--ghost opacity-70"}`}
                  aria-label={`Swap ${r.cost} studs for ${r.name}`}
                >
                  <span className="tf-num">{r.cost}</span>
                </button>
              </li>
            );
          })}
      </ul>

      <SpendCard p={p} venueId={venue.id} now={now} />

      {history.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold tracking-[-0.02em]">Recent studs</h2>
          <ul className="tf-card divide-y divide-line px-4">
            {history.map((h, i) => (
              <li key={i} className="flex items-center justify-between py-3 text-sm">
                <span>{h.reason}</span>
                <span className={`tf-num font-semibold ${h.studs < 0 ? "text-muted-foreground" : ""}`}>
                  {h.studs > 0 ? "+" : ""}
                  {h.studs}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function OpenCode({ r, now, demo }: { r: Redemption; now: number; demo: boolean }) {
  return (
    <section className="tf-card tf-pop flex flex-col items-center gap-3 p-5 text-center" aria-live="polite">
      <Eyebrow>Show this at the counter</Eyebrow>
      <p className="text-lg font-semibold tracking-[-0.02em]">{r.name}</p>
      <div className="tf-code" aria-label={`Code ${r.code.split("").join(" ")}`}>
        {r.code.split("").map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <p className="text-sm text-muted-foreground tf-num">
        Valid for {formatClock(r.expiresAt - now)}. If nobody confirms it, your studs come back.
      </p>
      <div className="flex w-full gap-2">
        <button type="button" onClick={() => void cancelRedemption(r.id, Date.now())} className="tf-btn tf-btn--ghost tf-btn--sm flex-1">
          Cancel
        </button>
        {demo && (
        <button
          type="button"
          onClick={() => {
            void confirmRedemption(r.id);
            getSound().play("stud-earn");
          }}
          className="tf-btn tf-btn--sm flex-1"
          title="In a real cafe the staff confirm this in their console"
        >
          Staff confirm (demo)
        </button>
        )}
      </div>
    </section>
  );
}

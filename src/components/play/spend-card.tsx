"use client";

import type { PlayerState } from "@/lib/play/store";
import { activeVisit } from "@/lib/play/store";

import { Eyebrow, Progress } from "./ui";

export const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/**
  The guest's spend card at a cafe: bills fill it across visits and a full card is a treat.
  It sits apart from studs on purpose, so spend never reads as buying studs.
*/
export function SpendCard({ p, venueId, now }: { p: PlayerState; venueId: string; now: number }) {
  const rules = p.venueInfo?.[venueId]?.spendCard;
  if (!rules) return null;
  const card = p.spend?.[venueId];
  // a guest with no card yet sees the head start a first bill gives them
  const fresh = !card || card.progress === null;
  const progress = fresh ? rules.headStart : card.progress!;
  const left = Math.max(0, rules.threshold - progress);
  const visit = activeVisit(p, now);
  const here = visit && visit.venueId === venueId ? visit : null;

  return (
    <section className="tf-card flex flex-col gap-3 p-5" aria-label="Spend card">
      <div className="flex items-center justify-between gap-2">
        <Eyebrow>Spend card</Eyebrow>
        {card && card.completed > 0 && (
          <span className="text-xs text-muted-foreground tf-num">
            {card.completed} {card.completed === 1 ? "card" : "cards"} filled
          </span>
        )}
      </div>
      <div>
        <p className="text-lg font-semibold tracking-[-0.02em]">{rules.reward} when you fill it</p>
        <p className="text-sm text-muted-foreground tf-num">
          {rupees(progress)} of {rupees(rules.threshold)}
          {fresh && rules.headStart > 0 ? `, with a ${rupees(rules.headStart)} head start from us` : `, ${rupees(left)} to go`}
        </p>
      </div>
      <Progress value={progress} max={rules.threshold} />
      {here ? (
        here.verified === false ? (
          <p className="text-sm text-muted-foreground">Check in with location on to add today&apos;s bill.</p>
        ) : here.billed ? (
          <p className="text-sm text-muted-foreground">Today&apos;s bill is on your card.</p>
        ) : here.billCode ? (
          <div className="flex items-center justify-between gap-3 rounded-[8px] bg-sunken p-3">
            <p className="text-sm leading-5">Show this when you pay, and staff add your bill.</p>
            <span className="font-mono text-2xl font-semibold tracking-[0.2em] tf-num" aria-label={`Bill code ${here.billCode.split("").join(" ")}`}>
              {here.billCode}
            </span>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Scan your table again to get today&apos;s bill code.</p>
        )
      ) : (
        <p className="text-sm text-muted-foreground">Scan your table when you visit, then show the code when you pay.</p>
      )}
      {rules.expiryDays > 0 && (
        <p className="text-xs text-muted-foreground">The card starts again if you don&apos;t visit for {rules.expiryDays} days.</p>
      )}
    </section>
  );
}

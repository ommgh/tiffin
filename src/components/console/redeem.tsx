"use client";

import { CheckCircle2 } from "lucide-react";
import { useState } from "react";

import {
  confirmRedemption,
  useNow,
  usePlayer,
  type Redemption,
} from "@/lib/play/store";
import { DEMO_VENUE } from "@/lib/play/venues";
import { cn } from "@/lib/utils";

import { PageHead, Panel } from "./shell";

/**
 * Staff type the guest's 4-digit code and confirm the treat. Codes last 10 minutes, then the guest's
 * studs go back. For now this finds codes made on this device; guests' own phones come with the API.
 */
export function ConsoleRedeem() {
  const p = usePlayer();
  const now = useNow(1000);
  const [code, setCode] = useState("");
  const [checked, setChecked] = useState<string | null>(null);
  const [done, setDone] = useState<Redemption | null>(null);

  const match =
    p && now && checked
      ? (p.redemptions.find(
          (r) =>
            r.code === checked &&
            r.venueId === DEMO_VENUE.id &&
            r.status === "active" &&
            r.expiresAt > now,
        ) ?? null)
      : null;
  const usedToday =
    p && now
      ? p.redemptions.filter(
          (r) =>
            r.venueId === DEMO_VENUE.id &&
            r.status === "used" &&
            now - r.createdAt < 86_400_000,
        )
      : [];

  const onCheck = (e: React.FormEvent) => {
    e.preventDefault();
    setDone(null);
    setChecked(code.length === 4 ? code : null);
  };
  const onConfirm = (r: Redemption) => {
    confirmRedemption(r.id);
    setDone(r);
    setChecked(null);
    setCode("");
  };

  return (
    <>
      <PageHead
        title="Redeem"
        body="Ask the guest for the 4-digit code on their phone, check it, then hand over the treat."
      />

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Panel>
          <form onSubmit={onCheck} className="flex flex-col gap-4">
            <label className="flex flex-col gap-2">
              <span className="text-sm font-medium">Guest&apos;s code</span>
              <input
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 4));
                  setChecked(null);
                }}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0000"
                aria-label="Four-digit code"
                className="tf-field h-16 text-center font-mono text-3xl tracking-[0.4em] tf-num"
              />
            </label>
            <button
              type="submit"
              className="tf-btn"
              disabled={code.length !== 4}
            >
              Check code
            </button>
          </form>

          {checked && !match && (
            <p className="mt-4 rounded-[6px] bg-tint-coral p-3 text-sm">
              No open code{" "}
              <span className="font-mono font-semibold">{checked}</span> right
              now. Codes last 10 minutes; the guest can make a new one from
              their rewards.
            </p>
          )}

          {match && now && (
            <div className="mt-4 flex flex-col gap-3 rounded-[8px] bg-tint-yellow p-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-lg font-semibold">{match.name}</p>
                <p className="text-sm text-muted-foreground tf-num">
                  {match.cost} studs
                </p>
              </div>
              <p className="text-sm text-muted-foreground tf-num">
                Code {match.code} ·{" "}
                {Math.max(0, Math.ceil((match.expiresAt - now) / 60000))} min
                left
              </p>
              <button
                type="button"
                className="tf-btn tf-btn--yellow"
                onClick={() => onConfirm(match)}
              >
                Confirm and hand over
              </button>
            </div>
          )}

          {done && (
            <p className="mt-4 flex items-center gap-2 rounded-[6px] bg-tint-blue p-3 text-sm font-medium">
              <CheckCircle2 className="size-4 text-positive" /> {done.name}{" "}
              confirmed for code {done.code}.
            </p>
          )}
        </Panel>

        <Panel title="Confirmed today" body="On this device, newest first.">
          {usedToday.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing yet. Confirmed treats show here.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {usedToday.map((r) => (
                <li
                  key={r.id}
                  className={cn(
                    "flex items-center justify-between gap-3 py-2.5 text-sm",
                  )}
                >
                  <span className="font-mono text-muted-foreground tf-num">
                    {r.code}
                  </span>
                  <span className="flex-1 font-medium">{r.name}</span>
                  <span className="text-muted-foreground tf-num">{r.cost}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs leading-5 text-muted-foreground">
            To try it: open the player app on this device, check in at the demo
            table, swap studs for a treat, then type its code here.
          </p>
        </Panel>
      </div>
    </>
  );
}

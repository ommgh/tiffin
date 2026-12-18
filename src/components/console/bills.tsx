"use client";

import { useCallback, useEffect, useState } from "react";

import { api, serverMode } from "@/lib/backend";
import { cn } from "@/lib/utils";

import { PageHead, Panel, SavedNote, useFlash } from "./shell";

type Card = { on: boolean; threshold: number; reward: string; headStartPct: number; maxBill: number; expiryDays: number };
type Bill = { id: string; at: number; amount: number; table: string; guest: string; completed: boolean; reward: string; voided: boolean };
type AddResult =
  | { ok: true; amount: number; progress: number; threshold: number; completed: boolean; reward: string; table: string; guest: string }
  | { ok: false; reason: string };

const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const clock = (t: number) => new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/**
  The spend card: staff type the guest's bill code and bill total when they pay. Rupees fill the
  guest's card across visits; a full card is a treat. It never turns into studs.
*/
export function ConsoleBills() {
  const [data, setData] = useState<{ card: Card; bills: Bill[]; role: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<{ card: Card; bills: Bill[]; role: string }>("/api/console/bills"));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load bills.");
    }
  }, []);

  useEffect(() => {
    // loads once on open; the state updates after the request answers
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (serverMode) void load();
  }, [load]);

  if (!serverMode)
    return (
      <>
        <PageHead title="Spend card" body="The spend card works once your cafe is on the live Tiffin console." />
      </>
    );

  return (
    <>
      <PageHead
        title="Spend card"
        body="Guests show a 4-digit bill code from their phone when they pay. Type it with the bill total, and their card fills up across visits. A full card earns the treat you pick."
      />
      {error && <p className="mb-4 rounded-md bg-tint-coral p-3 text-sm">{error}</p>}
      {!data ? (
        <div className="h-48 animate-pulse rounded-[12px] bg-sunken" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col gap-4">
            {data.card.on ? (
              <AddBill onAdded={load} maxBill={data.card.maxBill} />
            ) : (
              <Panel title="Add a bill" body="Switch on the spend card to start adding bills.">
                <span />
              </Panel>
            )}
            <BillLog bills={data.bills} onChange={load} />
          </div>
          <CardRules key={JSON.stringify(data.card)} card={data.card} owner={data.role === "owner"} onSaved={load} />
        </div>
      )}
    </>
  );
}

function AddBill({ onAdded, maxBill }: { onAdded: () => void; maxBill: number }) {
  const [code, setCode] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<AddResult | null>(null);
  const valid = /^\d{4}$/.test(code) && Number(amount) >= 1;
  return (
    <Panel title="Add a bill">
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid) return;
          setBusy(true);
          try {
            const r = await api<AddResult>("/api/console/bills", { body: { code, amount: Number(amount) } });
            setRes(r);
            if (r.ok) {
              setCode("");
              setAmount("");
              onAdded();
            }
          } catch (err) {
            setRes({ ok: false, reason: err instanceof Error ? err.message : "Couldn't add the bill." });
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Bill code</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              placeholder="4 digits"
              className="tf-field font-mono text-lg tracking-[0.2em]"
              aria-label="Guest's bill code"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Bill total in rupees</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
              inputMode="numeric"
              placeholder="e.g. 640"
              className="tf-field text-lg"
            />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">One bill per visit, up to {rupees(maxBill)}.</p>
        <button type="submit" className="tf-btn self-start" disabled={!valid || busy}>
          {busy ? "Adding…" : "Add to their card"}
        </button>
        {res &&
          (res.ok ? (
            res.completed ? (
              <div className="tf-pop rounded-[8px] bg-tint-yellow p-4" aria-live="polite">
                <p className="text-lg font-semibold">Card full. Hand over: {res.reward}</p>
                <p className="text-sm">
                  {res.guest} at {res.table} filled their card. Their next card starts at {rupees(res.progress)}.
                </p>
              </div>
            ) : (
              <p className="rounded-[8px] bg-sunken p-3 text-sm" aria-live="polite">
                Added {rupees(res.amount)} for {res.guest} at {res.table}. Their card is at {rupees(res.progress)} of {rupees(res.threshold)}.
              </p>
            )
          ) : (
            <p className="rounded-[8px] bg-tint-coral p-3 text-sm" aria-live="polite">
              {res.reason}
            </p>
          ))}
      </form>
    </Panel>
  );
}

function BillLog({ bills, onChange }: { bills: Bill[]; onChange: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <Panel title="Recent bills" body="Undo a bill typed by mistake. Only a guest's latest bill can be undone, and not one that filled a card.">
      {msg && <p className="mb-3 rounded-md bg-tint-coral p-3 text-sm">{msg}</p>}
      {bills.length === 0 ? (
        <p className="text-sm text-muted-foreground">No bills yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {bills.map((b) => (
            <li key={b.id} className={cn("flex items-center gap-3 py-2.5 text-sm", b.voided && "text-muted-foreground line-through")}>
              <span className="w-28 shrink-0 text-muted-foreground">{clock(b.at)}</span>
              <span className="min-w-0 flex-1 truncate">
                {b.guest} · {b.table}
                {b.completed ? ` · filled card: ${b.reward}` : ""}
              </span>
              <span className="tf-num font-semibold">{rupees(b.amount)}</span>
              {!b.voided && !b.completed && (
                <button
                  type="button"
                  className="text-xs font-semibold text-muted-foreground underline-offset-4 hover:underline"
                  onClick={async () => {
                    if (!window.confirm(`Undo the ${rupees(b.amount)} bill for ${b.guest}?`)) return;
                    try {
                      const r = await api<{ ok: boolean; reason?: string }>("/api/console/bills/void", { body: { id: b.id } });
                      setMsg(r.ok ? null : (r.reason ?? "Couldn't undo it."));
                      onChange();
                    } catch (e) {
                      setMsg(e instanceof Error ? e.message : "Couldn't undo it.");
                    }
                  }}
                >
                  Undo
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function CardRules({ card, owner, onSaved }: { card: Card; owner: boolean; onSaved: () => void }) {
  const [c, setC] = useState(card);
  const [err, setErr] = useState<string | null>(null);
  const saved = useFlash();
  const dirty = JSON.stringify(c) !== JSON.stringify(card);
  const num = (k: keyof Card) => (e: React.ChangeEvent<HTMLInputElement>) => setC({ ...c, [k]: Number(e.target.value) });
  const headStart = Math.floor((c.threshold * c.headStartPct) / 100);
  return (
    <Panel
      title="Card rules"
      body={owner ? "What a full card earns and how fast it fills. Changes apply to the next bill." : "Only the cafe's owner can change these."}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("/api/console/bills", { method: "PUT", body: c });
            setErr(null);
            saved.flash();
            onSaved();
          } catch (e2) {
            setErr(e2 instanceof Error ? e2.message : "Couldn't save.");
          }
        }}
      >
        <fieldset disabled={!owner} className="flex flex-col gap-4">
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={c.on} onChange={(e) => setC({ ...c, on: e.target.checked })} className="size-5" />
            <span className="text-sm font-medium">Spend card is on</span>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Treat for a full card</span>
            <input value={c.reward} onChange={(e) => setC({ ...c, reward: e.target.value })} maxLength={48} className="tf-field" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Card fills at (₹)</span>
              <input type="number" min={100} max={100000} step={50} value={c.threshold} onChange={num("threshold")} className="tf-field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Head start (%)</span>
              <input type="number" min={0} max={50} value={c.headStartPct} onChange={num("headStartPct")} className="tf-field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Most per bill (₹)</span>
              <input type="number" min={100} max={100000} step={100} value={c.maxBill} onChange={num("maxBill")} className="tf-field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Starts again after (days)</span>
              <input type="number" min={0} max={730} value={c.expiryDays} onChange={num("expiryDays")} className="tf-field" />
            </label>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            A new card starts at {rupees(headStart)}, because a card that&apos;s already partly filled gets finished more often.
            {c.expiryDays > 0 ? ` A card nobody adds to for ${c.expiryDays} days starts again.` : " Cards never run out."}
          </p>
        </fieldset>
        {owner && (
          <div className="flex items-center gap-3">
            <button type="submit" className="tf-btn tf-btn--sm" disabled={!dirty}>
              Save rules
            </button>
            <SavedNote show={saved.on} />
          </div>
        )}
        {err && <p className="rounded-md bg-tint-coral p-3 text-sm">{err}</p>}
      </form>
    </Panel>
  );
}

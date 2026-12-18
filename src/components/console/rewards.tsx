"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import {
  LIMITS,
  saveVenueConfig,
  useVenueConfig,
  type Reward,
  type Tone,
  type VenueConfig,
} from "@/lib/play/venue-config";
import { cn } from "@/lib/utils";

import {
  NumberField,
  PageHead,
  Panel,
  SavedNote,
  Toggle,
  useFlash,
} from "./shell";

const TONES: { tone: Tone; label: string; cls: string }[] = [
  { tone: "yellow", label: "Lemon", cls: "bg-yellow" },
  { tone: "coral", label: "Coral", cls: "bg-coral" },
  { tone: "blue", label: "Sky", cls: "bg-blue" },
];

const newId = () => {
  const b = new Uint8Array(4);
  crypto.getRandomValues(b);
  return `r-${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;
};

export function ConsoleRewards() {
  const cfg = useVenueConfig();
  const saved = useFlash();
  return (
    <RewardsEditor
      key={JSON.stringify([cfg.rewards, cfg.dailyTreatCap])}
      cfg={cfg}
      saved={saved}
    />
  );
}

/** Keyed by the saved values, so it starts from them and resets after a save. */
function RewardsEditor({
  cfg,
  saved,
}: {
  cfg: VenueConfig;
  saved: ReturnType<typeof useFlash>;
}) {
  const [items, setItems] = useState<Reward[]>(cfg.rewards);
  const [cap, setCap] = useState(cfg.dailyTreatCap);

  const edit = (id: string, patch: Partial<Reward>) =>
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const remove = (id: string) =>
    setItems((xs) => xs.filter((x) => x.id !== id));
  const add = () =>
    setItems((xs) =>
      [
        ...xs,
        {
          id: newId(),
          name: "",
          note: "",
          cost: 200,
          tone: "yellow" as const,
          active: true,
        },
      ].slice(0, 24),
    );

  const problems = items.filter(
    (r) =>
      !r.name.trim() ||
      !Number.isFinite(r.cost) ||
      r.cost < LIMITS.cost.min ||
      r.cost > LIMITS.cost.max,
  ).length;
  const valid = problems === 0 && Number.isFinite(cap) && cap >= 0;
  const dirty =
    JSON.stringify(items) !== JSON.stringify(cfg.rewards) ||
    cap !== cfg.dailyTreatCap;
  const live = items.filter((r) => r.active !== false).length;

  const save = () => {
    if (!valid) return;
    saveVenueConfig((c) => ({
      ...c,
      rewards: items.map((r) => ({
        ...r,
        name: r.name.trim(),
        note: r.note.trim(),
      })),
      dailyTreatCap: cap,
    }));
    saved.flash();
  };

  return (
    <>
      <PageHead
        title="Rewards"
        body="The treats guests swap their studs for, and what each one costs. Guests see the ones that are on, cheapest first."
        action={
          <div className="flex items-center gap-3 self-start">
            <SavedNote show={saved.on} />
            <button
              type="button"
              className="tf-btn tf-btn--sm"
              onClick={save}
              disabled={!valid || !dirty}
            >
              Save rewards
            </button>
          </div>
        }
      />

      <Panel
        title={`${live} treats on the menu`}
        body={`Prices run from ${LIMITS.cost.min} to ${LIMITS.cost.max} studs. A guest earns about 35 to 60 studs a visit.`}
      >
        <ul className="flex flex-col gap-3">
          {items.map((r) => {
            const bad =
              !r.name.trim() ||
              !Number.isFinite(r.cost) ||
              r.cost < LIMITS.cost.min ||
              r.cost > LIMITS.cost.max;
            return (
              <li
                key={r.id}
                className={cn(
                  "grid gap-3 rounded-[8px] p-3 ring-1 sm:grid-cols-[1.4fr_1.4fr_120px_auto] sm:items-end",
                  bad ? "ring-critical" : "ring-line",
                  r.active === false && "opacity-60",
                )}
              >
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Treat
                  </span>
                  <input
                    value={r.name}
                    onChange={(e) => edit(r.id, { name: e.target.value })}
                    placeholder="Masala chai"
                    maxLength={40}
                    className="tf-field"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Note for guests
                  </span>
                  <input
                    value={r.note}
                    onChange={(e) => edit(r.id, { note: e.target.value })}
                    placeholder="Any time, any table"
                    maxLength={60}
                    className="tf-field"
                  />
                </label>
                <NumberField
                  label="Studs"
                  value={r.cost}
                  onChange={(v) => edit(r.id, { cost: v })}
                  {...LIMITS.cost}
                />
                <div className="flex h-11 items-center gap-3">
                  <div
                    className="flex gap-1"
                    role="radiogroup"
                    aria-label="Colour"
                  >
                    {TONES.map((t) => (
                      <button
                        key={t.tone}
                        type="button"
                        role="radio"
                        aria-checked={r.tone === t.tone}
                        aria-label={t.label}
                        onClick={() => edit(r.id, { tone: t.tone })}
                        className={cn(
                          "size-6 rounded-[4px]",
                          t.cls,
                          r.tone === t.tone
                            ? "ring-2 ring-ink ring-offset-2 ring-offset-surface"
                            : "opacity-60",
                        )}
                      />
                    ))}
                  </div>
                  <Toggle
                    on={r.active !== false}
                    onChange={(v) => edit(r.id, { active: v })}
                    label={`${r.name || "Treat"} on the menu`}
                  />
                  <button
                    type="button"
                    onClick={() => remove(r.id)}
                    className="rounded-[4px] p-1.5 text-muted-foreground hover:bg-sunken hover:text-ink"
                    aria-label={`Remove ${r.name || "treat"}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={add}
          className="tf-btn tf-btn--ghost tf-btn--sm mt-4"
          disabled={items.length >= 24}
        >
          <Plus className="size-4" /> Add a treat
        </button>
        {problems > 0 && (
          <p className="mt-3 text-sm text-critical">
            {problems === 1 ? "One treat needs" : `${problems} treats need`} a
            name and a price between {LIMITS.cost.min} and {LIMITS.cost.max}{" "}
            studs.
          </p>
        )}
      </Panel>

      <Panel
        title="Daily cap"
        body="The most treats you hand out in a day. Guests see 'back tomorrow' once it's reached."
        className="mt-4"
      >
        <div className="max-w-xs">
          <NumberField
            label="Treats per day"
            value={cap}
            onChange={setCap}
            {...LIMITS.cap}
            suffix="treats"
            hint="Counted across all guests once the database is in."
          />
        </div>
      </Panel>
    </>
  );
}

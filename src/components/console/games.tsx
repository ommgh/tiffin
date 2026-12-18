"use client";

import { useState } from "react";

import { ModeChip } from "@/components/play/ui";
import { games, type Mode } from "@/lib/games";
import {
  LIMITS,
  saveVenueConfig,
  useVenueConfig,
  type Earning,
} from "@/lib/play/venue-config";

import {
  NumberField,
  PageHead,
  Panel,
  SavedNote,
  Toggle,
  useFlash,
} from "./shell";

const MODES: { mode: Mode; title: string; note: string }[] = [
  { mode: "solo", title: "Solo", note: "One player, beat your best" },
  { mode: "duo", title: "Duo", note: "Two players on one phone" },
  { mode: "group", title: "Group", note: "Pass the phone, 2 to 4 players" },
];

export function ConsoleGames() {
  const cfg = useVenueConfig();
  const saved = useFlash();

  const setGame = (id: string, on: boolean) =>
    saveVenueConfig((c) => ({
      ...c,
      gamesOff: on ? c.gamesOff.filter((x) => x !== id) : [...c.gamesOff, id],
    }));

  const onCount = games.length - cfg.gamesOff.length;

  return (
    <>
      <PageHead
        title="Games"
        body="Pick which games guests see at your tables and how many studs a run earns."
      />

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Panel
          title="Games on the menu"
          body={`${onCount} of ${games.length} on. Changes reach the tables straight away.`}
        >
          <div className="flex flex-col gap-5">
            {MODES.map((m) => (
              <div key={m.mode}>
                <div className="mb-2 flex items-baseline justify-between">
                  <h3 className="text-sm font-semibold">{m.title}</h3>
                  <span className="text-xs text-muted-foreground">
                    {m.note}
                  </span>
                </div>
                <ul className="divide-y divide-line rounded-[8px] ring-1 ring-line">
                  {games
                    .filter((g) => g.mode === m.mode)
                    .map((g) => {
                      const on = !cfg.gamesOff.includes(g.id);
                      return (
                        <li
                          key={g.id}
                          className="flex items-center gap-3 px-3 py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{g.name}</span>
                              <ModeChip mode={g.mode} />
                            </div>
                            <p className="truncate text-xs text-muted-foreground">
                              {g.blurb}
                            </p>
                          </div>
                          <Toggle
                            on={on}
                            onChange={(v) => setGame(g.id, v)}
                            label={`${g.name} ${on ? "on" : "off"}`}
                          />
                        </li>
                      );
                    })}
                </ul>
              </div>
            ))}
          </div>
        </Panel>

        <EarningForm
          key={JSON.stringify(cfg.earning)}
          savedEarning={cfg.earning}
          saved={saved}
        />
      </div>
    </>
  );
}

/** Keyed by the saved values, so it starts from them and resets after a save from anywhere. */
function EarningForm({
  savedEarning,
  saved,
}: {
  savedEarning: Earning;
  saved: ReturnType<typeof useFlash>;
}) {
  const [earn, setEarn] = useState<Earning>(savedEarning);
  const field = (k: keyof Earning) => (v: number) =>
    setEarn((e) => ({ ...e, [k]: v }));
  const valid = Object.values(earn).every((n) => Number.isFinite(n) && n >= 0);
  const dirty = JSON.stringify(earn) !== JSON.stringify(savedEarning);
  const typical =
    earn.checkIn + Math.min(earn.playCapPerVisit, earn.finish * 3);
  return (
    <Panel
      title="Studs per run"
      body="Studs are free to earn and never bought or cashed out."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          saveVenueConfig((c) => ({ ...c, earning: earn }));
          saved.flash();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Check in"
            value={earn.checkIn}
            onChange={field("checkIn")}
            {...LIMITS.earning}
            suffix="studs"
          />
          <NumberField
            label="Finish a game"
            value={earn.finish}
            onChange={field("finish")}
            {...LIMITS.earning}
            suffix="studs"
          />
          <NumberField
            label="New best"
            value={earn.personalBest}
            onChange={field("personalBest")}
            {...LIMITS.earning}
            suffix="studs"
          />
          <NumberField
            label="Win a match"
            value={earn.win}
            onChange={field("win")}
            {...LIMITS.earning}
            suffix="studs"
          />
        </div>
        <NumberField
          label="Most studs from games per visit"
          hint="Stops a single table farming studs. New bests still pay once per game."
          value={earn.playCapPerVisit}
          onChange={field("playCapPerVisit")}
          {...LIMITS.cap}
          suffix="studs"
        />
        <p className="rounded-[6px] bg-sunken p-3 text-sm">
          A guest who checks in and finishes 3 games earns{" "}
          <span className="font-semibold tf-num">{valid ? typical : "–"}</span>{" "}
          studs.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="tf-btn tf-btn--sm"
            disabled={!valid || !dirty}
          >
            Save studs
          </button>
          <SavedNote show={saved.on} />
        </div>
      </form>
    </Panel>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";

import { api, serverMode } from "@/lib/backend";
import { gameById, games } from "@/lib/games";

const BOARDS = games.filter((g) => g.mode === "solo").length + 1;

import { PageHead, Panel, SavedNote, useFlash } from "./shell";

type Rules = { on: boolean; prize: string; winners: number };
type Board = { game: string; rows: { position: number; name: string; tag: string; score: number; given: boolean }[] };
type Data = { rules: Rules; current: string; previous: string; month: string; boards: Board[]; lastMonth: Board[] | null; role: string };

const boardName = (id: string) => (id === "overall" ? "Overall (studs from games)" : (gameById(id)?.name ?? id));
const monthName = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, 15)).toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
};

/** Monthly leaderboards: set the prize, hand it to last month's winners, watch this month. */
export function ConsoleBoards() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<Data>("/api/console/boards"));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the leaderboards.");
    }
  }, []);

  useEffect(() => {
    // loads once on open; the state updates after the request answers
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (serverMode) void load();
  }, [load]);

  if (!serverMode) return <PageHead title="Leaderboard" body="Leaderboards work once your cafe is on the live Tiffin console." />;

  return (
    <>
      <PageHead
        title="Leaderboard"
        body="Each solo game has a monthly board of best scores at your cafe, plus an overall board of studs earned from games. Only games played at your tables count. Every finished game still earns its few studs."
      />
      {error && <p className="mb-4 rounded-md bg-tint-coral p-3 text-sm">{error}</p>}
      {!data ? (
        <div className="h-48 animate-pulse rounded-[12px] bg-sunken" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <div className="flex flex-col gap-4">
            {data.rules.on && data.rules.prize && data.lastMonth && (
              <Winners month={data.previous} boards={data.lastMonth} prize={data.rules.prize} onGiven={load} />
            )}
            <Panel title={`${monthName(data.month)} so far`}>
              <div className="grid gap-4 sm:grid-cols-2">
                {data.boards.map((b) => (
                  <div key={b.game}>
                    <p className="mb-1.5 text-sm font-semibold">{boardName(b.game)}</p>
                    {b.rows.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No scores yet.</p>
                    ) : (
                      <ol className="text-sm">
                        {b.rows.map((r) => (
                          <li key={r.position} className="flex gap-2 py-0.5">
                            <span className="w-5 text-muted-foreground tf-num">{r.position}</span>
                            <span className="min-w-0 flex-1 truncate">{r.name}</span>
                            <span className="tf-num">{r.score.toLocaleString("en-IN")}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                ))}
              </div>
            </Panel>
          </div>
          <PrizeRules key={JSON.stringify(data.rules)} rules={data.rules} owner={data.role === "owner"} onSaved={load} />
        </div>
      )}
    </>
  );
}

function Winners({ month, boards, prize, onGiven }: { month: string; boards: Board[]; prize: string; onGiven: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const withWinners = boards.filter((b) => b.rows.length > 0);
  return (
    <Panel
      title={`${monthName(month)} winners`}
      body={`Each winner gets ${prize}. They show the win on their phone with a player number; check it matches, hand over the prize, then mark it given.`}
    >
      {err && <p className="mb-3 rounded-md bg-tint-coral p-3 text-sm">{err}</p>}
      {withWinners.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nobody played last month, so there are no winners.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {withWinners.map((b) => (
            <div key={b.game}>
              <p className="mb-1 text-sm font-semibold">{boardName(b.game)}</p>
              <ul className="divide-y divide-line">
                {b.rows.map((r) => (
                  <li key={r.position} className="flex items-center gap-3 py-2 text-sm">
                    <span className="w-5 text-muted-foreground tf-num">{r.position}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {r.name} <span className="font-mono text-xs text-muted-foreground">player {r.tag}</span>
                    </span>
                    {r.given ? (
                      <span className="text-xs font-semibold text-positive">Given</span>
                    ) : (
                      <button
                        type="button"
                        className="tf-btn tf-btn--sm tf-btn--ghost"
                        onClick={async () => {
                          try {
                            const res = await api<{ ok: boolean; reason?: string }>("/api/console/boards", {
                              body: { month, game: b.game, position: r.position },
                            });
                            setErr(res.ok ? null : (res.reason ?? "Couldn't mark it."));
                            onGiven();
                          } catch (e) {
                            setErr(e instanceof Error ? e.message : "Couldn't mark it.");
                          }
                        }}
                      >
                        Mark given
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function PrizeRules({ rules, owner, onSaved }: { rules: Rules; owner: boolean; onSaved: () => void }) {
  const [r, setR] = useState(rules);
  const [err, setErr] = useState<string | null>(null);
  const saved = useFlash();
  const dirty = JSON.stringify(r) !== JSON.stringify(rules);
  return (
    <Panel
      title="Monthly prize"
      body={owner ? "A small treat in kind works best, like a coffee or a dessert. Prizes are never cash." : "Only the cafe's owner can change this."}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("/api/console/boards", { method: "PUT", body: r });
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
            <input type="checkbox" checked={r.on} onChange={(e) => setR({ ...r, on: e.target.checked })} className="size-5" />
            <span className="text-sm font-medium">Give a monthly prize</span>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Prize</span>
            <input value={r.prize} onChange={(e) => setR({ ...r, prize: e.target.value })} maxLength={48} placeholder="Free cold coffee" className="tf-field" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Winners per board</span>
            <input
              type="number"
              min={1}
              max={5}
              value={r.winners}
              onChange={(e) => setR({ ...r, winners: Number(e.target.value) })}
              className="tf-field w-24"
            />
          </label>
          <p className="text-xs leading-5 text-muted-foreground">
            With {r.winners} winners on each of the {BOARDS} boards, that&apos;s up to {r.winners * BOARDS} prizes a month.
          </p>
        </fieldset>
        {owner && (
          <div className="flex items-center gap-3">
            <button type="submit" className="tf-btn tf-btn--sm" disabled={!dirty || (r.on && !r.prize.trim())}>
              Save prize
            </button>
            <SavedNote show={saved.on} />
          </div>
        )}
        {err && <p className="rounded-md bg-tint-coral p-3 text-sm">{err}</p>}
      </form>
    </Panel>
  );
}

"use client";

import { Printer, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { TableQr } from "@/components/landing/table-qr";
import { Mark } from "@/components/logo";
import { serverMode } from "@/lib/backend";
import { loadPresence, rotateKeys, usePresence } from "@/lib/console-presence";
import { site } from "@/lib/site";
import {
  LIMITS,
  saveVenueConfig,
  useConsoleVenue,
  useVenueConfig,
} from "@/lib/play/venue-config";

import { NumberField, PageHead, Panel, SavedNote, useFlash } from "./shell";

/** Where table QR codes point: the live player app until the real domain is registered. */
const PLAY_ORIGIN = new URL(site.demoTableUrl).origin;

const codeFor = (prefix: string, n: number) =>
  `${prefix}${String(n).padStart(2, "0")}`;

export function ConsoleTables() {
  const cfg = useVenueConfig();
  const { prefix } = useConsoleVenue();
  const saved = useFlash();
  const presence = usePresence();
  const keyFor = (code: string) => presence?.keys[code] ?? null;
  const missing = serverMode && presence && !presence.demo && Array.from({ length: cfg.tables }, (_, i) => codeFor(prefix, i + 1)).some((c) => !keyFor(c));

  // a table added just now has no key until the save lands; ask again shortly
  useEffect(() => {
    if (!missing) return;
    const t = setTimeout(() => void loadPresence(true), 900);
    return () => clearTimeout(t);
  }, [missing, cfg.tables, presence]);

  return (
    <>
      <PageHead
        title="Tables & QR"
        body="One QR card per table. Guests scan it to start a visit and earn studs at your cafe."
        action={
          <button
            type="button"
            className="tf-btn tf-btn--sm tf-no-print self-start"
            onClick={() => window.print()}
          >
            <Printer className="size-4" /> Print cards
          </button>
        }
      />

      <Panel
        title="Tables"
        body={`Table codes start with ${prefix}, set when your cafe joins Tiffin.`}
        className="tf-no-print"
      >
        <TablesForm key={cfg.tables} savedTables={cfg.tables} saved={saved} />
      </Panel>

      {serverMode && presence && !presence.demo && (
        <Panel
          title="QR codes"
          body="Each card carries a secret key, so a typed-in or guessed table code earns nothing. If a card's photo gets passed around, make new codes and reprint: the old cards stop paying straight away."
          className="tf-no-print mt-4"
        >
          <div className="flex flex-wrap items-center gap-3">
            <RotateButton />
            {!presence.location && (
              <p className="text-sm text-muted-foreground">
                Set your cafe&apos;s location in Settings too, so only guests inside the cafe earn studs.
              </p>
            )}
          </div>
        </Panel>
      )}

      <div className="tf-print-grid mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cfg.tables }, (_, i) => {
          const code = codeFor(prefix, i + 1);
          const k = keyFor(code);
          const path = k ? `/t/${code}?k=${k}` : `/t/${code}`;
          const url = `${PLAY_ORIGIN}${path}`;
          const waiting = serverMode && !presence?.demo && !k;
          return (
            <article
              key={code}
              className="tf-print-card flex flex-col items-center gap-3 rounded-[12px] bg-surface p-5 text-center ring-1 ring-line"
            >
              <div className="flex items-center gap-2">
                <Mark className="size-6" />
                <span className="text-sm font-semibold">{cfg.name}</span>
              </div>
              {waiting ? (
                <div className="size-[148px] animate-pulse rounded-[8px] bg-sunken" aria-label="Loading QR code" />
              ) : (
                <TableQr value={url} size={148} label={`QR code for table ${String(i + 1).padStart(2, "0")}`} />
              )}
              <div>
                <p className="font-[family-name:var(--font-heading)] text-2xl leading-none">
                  Table {String(i + 1).padStart(2, "0")}
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Scan to play. Earn studs for treats.
                </p>
              </div>
              <a
                href={path}
                className="tf-no-print font-mono text-xs text-muted-foreground underline-offset-4 hover:underline"
              >
                {code}
              </a>
            </article>
          );
        })}
      </div>
    </>
  );
}

function TablesForm({
  savedTables,
  saved,
}: {
  savedTables: number;
  saved: ReturnType<typeof useFlash>;
}) {
  const [tables, setTables] = useState(savedTables);
  const valid =
    Number.isFinite(tables) &&
    tables >= LIMITS.tables.min &&
    tables <= LIMITS.tables.max;
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        saveVenueConfig((c) => ({ ...c, tables }));
        saved.flash();
      }}
    >
      <div className="w-44">
        <NumberField
          label="Number of tables"
          value={tables}
          onChange={setTables}
          {...LIMITS.tables}
        />
      </div>
      <button
        type="submit"
        className="tf-btn tf-btn--sm"
        disabled={!valid || tables === savedTables}
      >
        Save
      </button>
      <SavedNote show={saved.on} />
    </form>
  );
}

function RotateButton() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className="tf-btn tf-btn--ghost tf-btn--sm"
        disabled={busy}
        onClick={async () => {
          if (!window.confirm("Make new QR codes for every table? The cards on your tables now will stop paying studs until you print and put out the new ones.")) return;
          setBusy(true);
          setMsg(null);
          try {
            await rotateKeys();
            setMsg("New codes are ready. Print the cards and swap them on every table.");
          } catch (e) {
            setMsg(e instanceof Error ? e.message : "Couldn't make new codes. Try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <RefreshCw className="size-4" /> {busy ? "Making new codes…" : "Make new QR codes"}
      </button>
      {msg && <p className="text-sm">{msg}</p>}
    </>
  );
}

"use client";

import { Printer } from "lucide-react";
import { useState } from "react";

import { TableQr } from "@/components/landing/table-qr";
import { Mark } from "@/components/logo";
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

      <div className="tf-print-grid mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cfg.tables }, (_, i) => {
          const code = codeFor(prefix, i + 1);
          const url = `${PLAY_ORIGIN}/t/${code}`;
          return (
            <article
              key={code}
              className="tf-print-card flex flex-col items-center gap-3 rounded-[12px] bg-surface p-5 text-center ring-1 ring-line"
            >
              <div className="flex items-center gap-2">
                <Mark className="size-6" />
                <span className="text-sm font-semibold">{cfg.name}</span>
              </div>
              <TableQr value={url} size={148} label={`QR code for table ${String(i + 1).padStart(2, "0")}`} />
              <div>
                <p className="font-[family-name:var(--font-heading)] text-2xl leading-none">
                  Table {String(i + 1).padStart(2, "0")}
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Scan to play. Earn studs for treats.
                </p>
              </div>
              <a
                href={`/t/${code}`}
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

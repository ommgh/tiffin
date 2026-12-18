"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient } from "@/lib/auth-client";
import { serverMode } from "@/lib/backend";

import {
  resetVenueConfig,
  saveVenueConfig,
  useConsoleVenue,
  useVenueConfig,
} from "@/lib/play/venue-config";

import { PageHead, Panel, SavedNote, useFlash } from "./shell";

export function ConsoleSettings() {
  const cfg = useVenueConfig();
  const router = useRouter();
  const saved = useFlash();

  return (
    <>
      <PageHead
        title="Settings"
        body="Your cafe's details as guests see them."
      />

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <DetailsForm
          key={`${cfg.name}|${cfg.area}`}
          savedName={cfg.name}
          savedArea={cfg.area}
          saved={saved}
        />

        <Panel
          title="Start over"
          body={
            serverMode
              ? "Put games, studs, rewards and tables back to Tiffin's defaults. Your cafe's name stays."
              : "Put games, studs, rewards and tables back to the demo defaults on this device."
          }
        >
          <button
            type="button"
            className="tf-btn tf-btn--ghost tf-btn--sm"
            onClick={() => {
              if (
                window.confirm(
                  serverMode ? "Put every console setting back to the defaults?" : "Put every console setting back to the demo defaults?",
                )
              )
                resetVenueConfig();
            }}
          >
            Reset to defaults
          </button>
        </Panel>

        {serverMode && (
          <Panel title="Account" body="Sign out of the console on this device.">
            <button
              type="button"
              className="tf-btn tf-btn--ghost tf-btn--sm"
              onClick={async () => {
                await authClient.signOut();
                router.replace("/console/login");
              }}
            >
              Sign out
            </button>
          </Panel>
        )}
      </div>
    </>
  );
}

function DetailsForm({
  savedName,
  savedArea,
  saved,
}: {
  savedName: string;
  savedArea: string;
  saved: ReturnType<typeof useFlash>;
}) {
  const [name, setName] = useState(savedName);
  const [area, setArea] = useState(savedArea);
  const { prefix } = useConsoleVenue();
  const valid = name.trim().length > 0;
  const dirty = name.trim() !== savedName || area.trim() !== savedArea;
  return (
    <Panel title="Cafe details">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          saveVenueConfig((c) => ({ ...c, name, area }));
          saved.flash();
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Cafe name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={48}
            className="tf-field"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Area or tagline</span>
          <input
            value={area}
            onChange={(e) => setArea(e.target.value)}
            maxLength={48}
            placeholder="Hauz Khas Village"
            className="tf-field"
          />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Table code prefix</span>
          <p className="flex h-11 items-center rounded-[4px] bg-sunken px-3 font-mono text-muted-foreground">
            {prefix}
          </p>
          <span className="text-xs text-muted-foreground">
            Set when your cafe joins, so printed QR cards keep working.
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="tf-btn tf-btn--sm"
            disabled={!valid || !dirty}
          >
            Save details
          </button>
          <SavedNote show={saved.on} />
        </div>
      </form>
    </Panel>
  );
}

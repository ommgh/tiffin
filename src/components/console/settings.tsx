"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient } from "@/lib/auth-client";
import { serverMode } from "@/lib/backend";
import { clearPin, savePin, usePresence } from "@/lib/console-presence";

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

        {serverMode && <LocationPanel />}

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

/** The cafe's map pin. With it set, a check-in pays studs only from inside the cafe. */
function LocationPanel() {
  const presence = usePresence();
  if (!presence) return <Panel title="Cafe location"><div className="h-24 animate-pulse rounded-[6px] bg-sunken" /></Panel>;
  if (presence.demo)
    return (
      <Panel title="Cafe location" body="This is the public demo cafe, so anyone can check in from anywhere.">
        <span />
      </Panel>
    );
  const loc = presence.location;
  return <LocationForm key={loc ? `${loc.lat},${loc.lng},${loc.radiusM}` : "none"} saved={loc} />;
}

function LocationForm({ saved }: { saved: { lat: number; lng: number; radiusM: number } | null }) {
  const [lat, setLat] = useState(saved ? String(saved.lat) : "");
  const [lng, setLng] = useState(saved ? String(saved.lng) : "");
  const [radius, setRadius] = useState(saved?.radiusM ?? 150);
  const [busy, setBusy] = useState<null | "locating" | "saving">(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const la = Number(lat);
  const ln = Number(lng);
  const valid = lat.trim() !== "" && lng.trim() !== "" && Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180 && radius >= 50 && radius <= 1000;
  const dirty = !saved || saved.lat !== la || saved.lng !== ln || saved.radiusM !== radius;

  const here = () => {
    if (!navigator.geolocation) return setMsg({ tone: "bad", text: "This browser can't share its location. Type the numbers instead." });
    setBusy("locating");
    setMsg(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLat(p.coords.latitude.toFixed(6));
        setLng(p.coords.longitude.toFixed(6));
        setBusy(null);
        setMsg({ tone: "ok", text: `Got it, accurate to about ${Math.round(p.coords.accuracy)} m. Check the map link, then save.` });
      },
      () => {
        setBusy(null);
        setMsg({ tone: "bad", text: "Couldn't get this device's location. Allow location for this site, or type the numbers from Google Maps." });
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  };

  return (
    <Panel
      title="Cafe location"
      body={
        saved
          ? "Guests earn studs only when their phone is inside this circle. Outside it they can still play for fun."
          : "Not set, so a check-in from anywhere earns studs. Stand inside the cafe and use this device's location, or paste the numbers from Google Maps."
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid) return;
          setBusy("saving");
          setMsg(null);
          try {
            await savePin(la, ln, radius);
            setMsg({ tone: "ok", text: "Saved. Check-ins now need to be inside the cafe." });
          } catch (err) {
            setMsg({ tone: "bad", text: err instanceof Error ? err.message : "Couldn't save. Try again." });
          } finally {
            setBusy(null);
          }
        }}
      >
        <button type="button" className="tf-btn tf-btn--ghost tf-btn--sm self-start" onClick={here} disabled={busy !== null}>
          {busy === "locating" ? "Finding this device…" : "Use this device's location"}
        </button>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Latitude</span>
            <input value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" placeholder="28.5535" className="tf-field font-mono" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Longitude</span>
            <input value={lng} onChange={(e) => setLng(e.target.value)} inputMode="decimal" placeholder="77.1940" className="tf-field font-mono" />
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Radius in metres</span>
          <input
            type="number"
            min={50}
            max={1000}
            step={10}
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            className="tf-field w-32"
          />
          <span className="text-xs text-muted-foreground">150 m covers most cafes and the phone&apos;s usual error indoors.</span>
        </label>
        {valid && (
          <a
            href={`https://www.google.com/maps?q=${la},${ln}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-semibold underline underline-offset-4"
          >
            See this spot on Google Maps
          </a>
        )}
        {msg && <p className={`rounded-md p-3 text-sm ${msg.tone === "bad" ? "bg-tint-coral" : "bg-sunken"}`}>{msg.text}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="tf-btn tf-btn--sm" disabled={!valid || !dirty || busy !== null}>
            {busy === "saving" ? "Saving…" : "Save location"}
          </button>
          {saved && (
            <button
              type="button"
              className="text-sm font-semibold text-muted-foreground"
              disabled={busy !== null}
              onClick={async () => {
                if (!window.confirm("Remove the cafe's location? Check-ins from anywhere will earn studs again.")) return;
                try {
                  await clearPin();
                } catch (err) {
                  setMsg({ tone: "bad", text: err instanceof Error ? err.message : "Couldn't remove it. Try again." });
                }
              }}
            >
              Remove location
            </button>
          )}
        </div>
      </form>
    </Panel>
  );
}

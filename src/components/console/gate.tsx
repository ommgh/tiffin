"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { api, ApiError } from "@/lib/backend";
import { setConsoleConfig, setConsoleVenue, type VenueConfig } from "@/lib/play/venue-config";

/*
  Server mode only: the console needs a signed-in staff account that belongs to a cafe.
  No session sends you to /console/login; an account with no cafe yet gets the "set up your cafe"
  form; otherwise the cafe's settings load and the console renders.
*/

type ConfigResponse = { venue: { id: string; name: string; prefix: string }; config: VenueConfig; role: "owner" | "staff" };
type State = { kind: "loading" } | { kind: "no-venue" } | { kind: "ready"; role: "owner" | "staff" } | { kind: "error"; message: string };

export function ConsoleGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    try {
      const r = await api<ConfigResponse>("/api/console/config");
      setConsoleVenue(r.venue);
      setConsoleConfig(r.config);
      setState({ kind: "ready", role: r.role });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) router.replace(`/console/login?next=${encodeURIComponent(path)}`);
      else if (e instanceof ApiError && e.status === 403) setState({ kind: "no-venue" });
      else setState({ kind: "error", message: e instanceof Error ? e.message : "Couldn't load your cafe." });
    }
    // path is read once, for the return address
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  useEffect(() => {
    // fetch on mount; setState happens after the request
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (state.kind === "loading")
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted-foreground" aria-busy>
        Loading your cafe…
      </div>
    );
  if (state.kind === "error")
    return (
      <div className="mx-auto flex max-w-md flex-col gap-3 py-16 text-center">
        <p className="font-semibold">{state.message}</p>
        <button type="button" className="tf-btn tf-btn--sm self-center" onClick={() => void load()}>
          Try again
        </button>
      </div>
    );
  if (state.kind === "no-venue") return <CreateVenue onDone={() => void load()} />;
  return <>{children}</>;
}

function CreateVenue({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5 py-10">
      <div>
        <h1 className="text-[28px] leading-tight">Set up your cafe</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Name it as guests know it. You get Tiffin&apos;s starter rewards and 12 tables, and can change everything after.
        </p>
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await api("/api/console/venue", { body: { name, area } });
            onDone();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Couldn't create the cafe.");
            setBusy(false);
          }
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Cafe name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={48} required placeholder="Blue Door Cafe" className="tf-field" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Area</span>
          <input value={area} onChange={(e) => setArea(e.target.value)} maxLength={48} placeholder="Hauz Khas Village" className="tf-field" />
        </label>
        {error && <p className="rounded-[6px] bg-tint-coral p-3 text-sm">{error}</p>}
        <button type="submit" className="tf-btn" disabled={busy || !name.trim()}>
          {busy ? "Setting up…" : "Create my cafe"}
        </button>
      </form>
    </div>
  );
}

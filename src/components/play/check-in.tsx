"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { BrickScene } from "@/components/bricks/brick-scene";
import { Logo } from "@/components/logo";
import type { Award } from "@/lib/play/economy";
import { checkIn, type CheckIn as CheckInResult, type CheckInOptions } from "@/lib/play/store";
import { serverMode } from "@/lib/backend";
import { DEMO_TABLE, findTable } from "@/lib/play/venues";

import { Eyebrow, Stud, Skeleton } from "./ui";

type Pos = { lat: number; lng: number; acc: number };

/** Ask the phone where it is. Resolves null if the guest says no or it takes too long. */
function locate(): Promise<Pos | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  });
}

const metres = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10_000 ? 0 : 1)} km` : `${Math.round(m / 10) * 10} m`);

/** The page a table QR opens: starts the visit and pays the check-in studs. */
export function CheckIn({ code }: { code: string }) {
  const [res, setRes] = useState<CheckInResult | null>(null);
  const [asking, setAsking] = useState<null | "ask" | "locating" | "denied">(null);
  const done = useRef(false);
  // on the server the venue is known once the check-in answers; on the device, right away
  const t = serverMode ? (res?.ok ? findTable(res.table) : null) : findTable(code);

  const key = () => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("k"));

  const run = async (opts: Omit<CheckInOptions, "key"> = {}) => {
    const r = await checkIn(code, Date.now(), { ...opts, key: key() });
    if (!r.ok && r.need === "location") {
      setAsking("ask");
      return;
    }
    setAsking(null);
    setRes(r);
  };

  const share = async () => {
    setAsking("locating");
    const pos = await locate();
    if (!pos) return setAsking("denied");
    await run({ position: pos });
  };

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  if (asking) {
    return (
      <main className="tf-page flex flex-1 flex-col justify-center gap-5 text-center">
        <div className="text-[28px]">
          <Logo />
        </div>
        <h1 className="text-3xl font-semibold tracking-[-0.04em] text-balance">
          {asking === "denied" ? "We couldn't get your location." : "One quick check before you earn."}
        </h1>
        <p className="text-muted-foreground text-balance">
          {asking === "denied"
            ? "Studs are only paid inside the cafe. Allow location for this site in your browser, then try again. You can still play for fun."
            : "Studs are only paid inside the cafe. Share your location once so we can tell you're here. We don't keep it."}
        </p>
        <button type="button" className="tf-btn tf-btn--lg self-center" disabled={asking === "locating"} onClick={() => void share()}>
          {asking === "locating" ? "Checking…" : asking === "denied" ? "Try again" : "Share location"}
        </button>
        <button type="button" className="text-sm font-semibold text-muted-foreground" onClick={() => void run({ skipLocation: true })}>
          Play without studs
        </button>
      </main>
    );
  }

  if (serverMode && !res) {
    return (
      <main className="tf-page flex flex-1 flex-col items-center justify-center gap-4" aria-busy>
        <Skeleton className="h-36 w-48" />
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-6 w-56" />
      </main>
    );
  }

  if (!t) {
    return (
      <main className="tf-page flex flex-1 flex-col justify-center gap-4 text-center">
        <div className="text-[28px]">
          <Logo />
        </div>
        <h1 className="text-3xl font-semibold tracking-[-0.04em] text-balance">We can&apos;t find that table.</h1>
        <p className="text-muted-foreground">
          {res && !res.ok && res.reason && res.reason !== "We can't find that table."
            ? res.reason
            : "The code may be smudged. Try scanning again, or ask the staff."}
        </p>
        <Link href={`/t/${DEMO_TABLE}`} className="tf-btn tf-btn--yellow self-center">
          Use the demo table
        </Link>
        <Link href="/play" className="text-sm font-semibold text-muted-foreground">
          Just play for fun
        </Link>
      </main>
    );
  }

  const awards: Award[] = res && res.ok ? res.awards : [];
  const total = awards.reduce((a, b) => a + b.studs, 0);

  return (
    <main className="tf-page flex flex-1 flex-col gap-6">
      <header className="pt-1 text-[24px]">
        <Logo />
      </header>
      <section className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
        <BrickScene
          className="tf-pop h-36 w-auto"
          camera={{ scale: 26 }}
          bricks={[
            { w: 4, d: 2, tone: "coral" },
            { w: 4, d: 2, tone: "yellow", y: 1.2 },
            { w: 4, d: 2, tone: "blue", y: 2.4, imprint: t.code.slice(t.venue.prefix.length) },
          ]}
          imprintSize={44}
        />
        <div className="flex flex-col items-center gap-2">
          <Eyebrow>{t.venue.area}</Eyebrow>
          <h1 className="text-4xl leading-[1.02] font-semibold tracking-[-0.045em] text-balance">Welcome to {t.venue.name}</h1>
          <p className="text-lg text-muted-foreground">You&apos;re at table {t.table}. Your visit lasts 3 hours.</p>
        </div>
        {!res ? (
          <Skeleton className="h-16 w-64" />
        ) : res.ok && res.verified === false ? (
          <div className="flex flex-col items-center gap-3">
            <p className="max-w-xs text-sm leading-5 text-muted-foreground text-balance">
              {typeof res.distance === "number"
                ? `Your phone puts you about ${metres(res.distance)} from the cafe, so games won't pay studs. You can still play for fun.`
                : "Games won't pay studs until we can check you're at the cafe. You can still play for fun."}
            </p>
            <button type="button" className="tf-btn tf-btn--sm tf-btn--ghost" onClick={() => void share()}>
              Check my location again
            </button>
          </div>
        ) : total > 0 ? (
          <div className="tf-pop flex flex-col items-center gap-2">
            <span className="tf-studs !px-4 !py-2 text-lg">
              <Stud className="!h-5 !w-5" />
              <span className="tf-num">+{total} studs</span>
            </span>
            <p className="text-sm text-muted-foreground">{awards.map((a) => a.reason).join(", ")}.</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">You&apos;re already checked in. Studs from games are still on.</p>
        )}
      </section>
      <div className="flex flex-col gap-3">
        <Link href="/play" className="tf-btn tf-btn--lg w-full">
          Start playing
        </Link>
        <p className="text-center text-xs leading-5 text-muted-foreground">
          Finish a game for 5 studs, beat your best for 15. Swap studs for treats at the counter.
        </p>
      </div>
    </main>
  );
}

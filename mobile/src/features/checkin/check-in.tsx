import { Stack, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Linking, View } from "react-native";

import { DEMO_TABLE } from "~/lib/config";
import { cheer, nope, thud } from "~/lib/haptics";
import { locate, mayLocate, type NoFix } from "~/lib/location";
import { activeVisit, checkIn, setSetting, useNow, usePlayer, type CheckInResult, type Position } from "~/lib/store";
import { tableParams } from "~/lib/table-link";
import { Button, Chip, formatLeft, Heading, Logo, Note, Screen, Skeleton, Text, TextButton } from "~/ui";

import { useBackHome, useGoHome } from "./go-home";
import { IconButton } from "./icon-button";
import { StudBurst, TableStack } from "./reward";

type Ok = Extract<CheckInResult, { ok: true }>;
type Phase =
  | { at: "checking" }
  /** the cafe wants to know we're there: asking, looking, or why it didn't work */
  | { at: "location"; cafe: string | null; looking: boolean; why: NoFix | null }
  | { at: "done"; res: Ok }
  | { at: "failed"; kind: "card" | "unknown" | "trouble"; reason: string };

/** The server's answer for a code that belongs to no cafe (src/server/core/players.ts). */
const UNKNOWN_TABLE = "We can't find that table.";

const metres = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10_000 ? 0 : 1)} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`);

/** What a table QR opens: starts the visit and pays the check-in studs. */
export function CheckIn({ code, tableKey }: { code: string; tableKey: string | null }) {
  const router = useRouter();
  const goHome = useGoHome();
  const swipe = useBackHome(goHome);
  const [phase, setPhase] = useState<Phase>({ at: "checking" });
  const started = useRef(false);

  const run = async (o: { position?: Position; skipLocation?: boolean } = {}) => {
    const res = await checkIn(code, { ...o, key: tableKey });
    if (res.ok) {
      // they're at a table, so they don't need the first-run screens
      setSetting("welcomed", true);
      if (res.awards.length) cheer();
      else thud();
      return setPhase({ at: "done", res });
    }
    if (res.need === "location") {
      const cafe = res.venueName ?? null;
      // said yes on an earlier visit: no need to ask again
      if (!o.position && (await mayLocate())) return share(cafe);
      return setPhase({ at: "location", cafe, looking: false, why: null });
    }
    nope();
    setPhase({ at: "failed", kind: res.need === "card" ? "card" : res.reason === UNKNOWN_TABLE ? "unknown" : "trouble", reason: res.reason });
  };

  const share = async (cafe: string | null) => {
    setPhase({ at: "location", cafe, looking: true, why: null });
    const fix = await locate();
    if (!fix.ok) return setPhase({ at: "location", cafe, looking: false, why: fix.why });
    await run({ position: fix.position });
  };

  const start = (o?: { skipLocation: boolean }) => {
    setPhase({ at: "checking" });
    void run(o);
  };

  // once per scan: the route gives every scan its own key, so this never repeats on a re-render
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // a scan replaces this screen, so back from the camera still goes to the tabs
  const scan = () => router.replace("/scan");
  const demo = () => router.replace({ pathname: "/t/[code]", params: tableParams({ code: DEMO_TABLE, key: null }) });

  return (
    <Screen>
      <Stack.Screen options={{ gestureEnabled: swipe }} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Logo />
        <IconButton icon="close" label="Go to the games" onPress={goHome} />
      </View>
      {phase.at === "checking" ? (
        <Checking code={code} />
      ) : phase.at === "location" ? (
        <AskLocation {...phase} onShare={() => void share(phase.cafe)} onSkip={() => start({ skipLocation: true })} />
      ) : phase.at === "done" ? (
        <Arrived res={phase.res} onCheckAgain={(cafe) => void share(cafe)} onPlay={goHome} />
      ) : phase.kind === "card" ? (
        <Message
          title="This one needs a fresh scan."
          body="Typed codes and old cards don't earn studs here. Point your camera at the QR on your table. If that's what you just did, ask the staff for a new card."
          primary={["Scan my table", scan]}
          onPlay={goHome}
        />
      ) : phase.kind === "unknown" ? (
        <Message
          title="We can't find that table."
          body={`No cafe has a table called ${code}. The code may be smudged, so try the scan again or ask the staff.`}
          primary={["Scan again", scan]}
          second={["Use the demo table", demo]}
          onPlay={goHome}
        />
      ) : (
        <Message title="We couldn't check you in." body={phase.reason} primary={["Try again", () => start()]} onPlay={goHome} />
      )}
    </Screen>
  );
}

function Checking({ code }: { code: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16 }}>
      <Skeleton height={150} width={190} />
      <Skeleton height={34} width={250} />
      <Text muted center accessibilityLiveRegion="polite">
        Finding table {code}…
      </Text>
    </View>
  );
}

function Message({
  title,
  body,
  primary,
  second,
  onPlay,
}: {
  title: string;
  body: string;
  primary: [string, () => void];
  second?: [string, () => void];
  onPlay: () => void;
}) {
  return (
    <>
      <View accessibilityLiveRegion="polite" style={{ flex: 1, justifyContent: "center", gap: 12 }}>
        <Heading center>{title}</Heading>
        <Text muted center>
          {body}
        </Text>
      </View>
      <View style={{ gap: 10 }}>
        <Button size="lg" onPress={primary[1]}>
          {primary[0]}
        </Button>
        {second && (
          <Button variant="ghost" onPress={second[1]}>
            {second[0]}
          </Button>
        )}
        <TextButton onPress={onPlay}>Just play for fun</TextButton>
      </View>
    </>
  );
}

const WHY: Record<NoFix, { title: string; body: string; settings?: boolean }> = {
  denied: { title: "No location, no studs.", body: "Studs are only paid inside the cafe, so we need one look at where you are. You can still play for fun." },
  blocked: { title: "Location is switched off for Tiffin.", body: "Allow location for Tiffin in your phone's settings, then come back here. You can still play for fun.", settings: true },
  rough: {
    title: "We only got a rough area.",
    body: "Your phone is sharing an approximate location, which is too wide to tell one cafe from the next. Switch on precise location for Tiffin in settings, then come back here.",
    settings: true,
  },
  off: { title: "Your phone's location is off.", body: "Switch location on, then try again. You can still play for fun." },
  timeout: { title: "We couldn't find you in time.", body: "Phones struggle deep indoors. Moving nearer a window or the door usually does it." },
};

function AskLocation({
  cafe,
  looking,
  why,
  onShare,
  onSkip,
}: {
  cafe: string | null;
  looking: boolean;
  why: NoFix | null;
  onShare: () => void;
  onSkip: () => void;
}) {
  const place = cafe ?? "the cafe";
  const w = why && WHY[why];
  const [sentAway, setSentAway] = useState(false);

  // back from the phone's settings with location allowed: carry on without another tap
  useEffect(() => {
    if (!sentAway) return;
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      setSentAway(false);
      void mayLocate().then((ok) => {
        if (ok) onShare();
      });
    });
    return () => sub.remove();
  }, [sentAway, onShare]);

  const toSettings = () => {
    setSentAway(true);
    void Linking.openSettings();
  };

  return (
    <>
      <View accessibilityLiveRegion="polite" style={{ flex: 1, justifyContent: "center", gap: 12 }}>
        <Heading center>{looking ? "Looking for you." : w ? w.title : "One quick check before you earn."}</Heading>
        <Text muted center>
          {looking
            ? `Checking you're at ${place}. This can take a few seconds indoors.`
            : w
              ? w.body
              : `Studs are only paid inside the cafe. Share your location so we can tell you're at ${place}. It's used for this check and never kept.`}
        </Text>
      </View>
      <View style={{ gap: 10 }}>
        <Button size="lg" busy={looking} onPress={w?.settings ? toSettings : onShare}>
          {looking ? "Checking" : w?.settings ? "Open settings" : w ? "Try again" : "Continue"}
        </Button>
        {!looking && <TextButton onPress={onSkip}>Play without studs</TextButton>}
      </View>
    </>
  );
}

function Arrived({ res, onCheckAgain, onPlay }: { res: Ok; onCheckAgain: (cafe: string | null) => void; onPlay: () => void }) {
  const player = usePlayer();
  const now = useNow(30_000);
  const info = player?.venueInfo[res.venueId];
  const venue = info?.venue;
  const number = venue ? res.table.slice(venue.prefix.length) : res.table;
  const visit = activeVisit(player, now);
  const total = res.awards.reduce((a, b) => a + b.studs, 0);
  const earn = info?.earning;

  return (
    <>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 18 }}>
        <TableStack number={number} />
        <View accessibilityLiveRegion="polite" style={{ alignItems: "center", gap: 8 }}>
          {!!venue?.area && (
            <View>
              <Chip>{venue.area}</Chip>
            </View>
          )}
          <Heading center>Welcome to {venue?.name ?? "your table"}</Heading>
          <Text size="lg" muted center>
            You&apos;re at table {venue ? Number(number) : number}. {res.fresh || !visit ? "Your visit lasts 3 hours." : `${formatLeft(visit.expiresAt - now)} left on this visit.`}
          </Text>
        </View>
        {!res.verified ? (
          <View style={{ alignSelf: "stretch", gap: 12 }}>
            <Note tone="yellow">
              {typeof res.distance === "number"
                ? `Your phone puts you about ${metres(res.distance)} from the cafe, so games won't pay studs yet. You can still play for fun.`
                : "Games won't pay studs until we can check you're at the cafe. You can still play for fun."}
            </Note>
            <Button variant="ghost" size="sm" onPress={() => onCheckAgain(venue?.name ?? null)}>
              Check my location again
            </Button>
          </View>
        ) : total > 0 ? (
          <StudBurst total={total} reasons={res.awards.map((a) => a.reason).join(", ")} />
        ) : (
          <Text size="sm" muted center>
            {res.fresh ? "Studs from games are on." : "You're already checked in. Studs from games are still on."}
          </Text>
        )}
      </View>
      <View style={{ gap: 12 }}>
        <Button size="lg" onPress={onPlay}>
          Start playing
        </Button>
        {res.verified && earn && (earn.finish > 0 || earn.personalBest > 0) && (
          <Text size="xs" muted center>
            {[earn.finish > 0 && `finish a game for ${earn.finish} studs`, earn.personalBest > 0 && `beat your best for ${earn.personalBest}`]
              .filter(Boolean)
              .join(", ")
              .replace(/^./, (l) => l.toUpperCase())}
            . Swap studs for treats at the counter.
          </Text>
        )}
      </View>
    </>
  );
}

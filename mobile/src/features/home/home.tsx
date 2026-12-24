import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { homeVenue, refresh, useOffline, usePlayer } from "~/lib/store";
import { Card, Logo, Note, Screen, Skeleton, Studs, Text, TextButton } from "~/ui";

import { GameSections } from "./game-sections";
import { LeadersRow, OpenCode, SpendRow, TreatNudge, YourCafes } from "./rows";
import { usePull } from "./use-pull";
import { useVisit } from "./use-visit";
import { ScanCard, VisitCard } from "./visit-card";

export function Home() {
  const p = usePlayer();
  const offline = useOffline();
  const at = useVisit();
  const pull = usePull(refresh);
  // the cafe you're at, or else the one you visit most (no visit outlasts Infinity)
  const cafe = at?.venue ?? homeVenue(p, Infinity);
  const id = cafe?.venue.id;
  const studs = (id && p?.venues[id]?.studs) || 0;

  return (
    <Screen tabs {...pull}>
      <Header loading={!p && !offline} studs={studs} venueId={id} venueName={cafe?.venue.name} />
      {offline && <Offline reason={offline} cached={!!p} />}
      {!p && !offline ? (
        <>
          <Skeleton height={300} />
          <Skeleton height={84} />
        </>
      ) : (
        <>
          {p?.redemptions
            .filter((r) => r.status === "active")
            .map((r) => (
              <OpenCode key={r.id} redemption={r} venue={p.venueInfo[r.venueId]} />
            ))}
          {p && at ? (
            <>
              <VisitCard player={p} visit={at.visit} venue={at.venue} />
              <TreatNudge venue={at.venue} studs={studs} />
              <SpendRow player={p} venue={at.venue} />
            </>
          ) : (
            <>
              <ScanCard player={p} />
              {p && <YourCafes player={p} />}
            </>
          )}
          {cafe && <LeadersRow venue={cafe} />}
        </>
      )}
      <GameSections bests={p?.bests} off={at?.venue.gamesOff} />
      <Text size="xs" muted center>
        Play is always free. Studs are earned at the table and swapped for treats, never bought or cashed out.
      </Text>
    </Screen>
  );
}

function Header({ loading, studs, venueId, venueName }: { loading: boolean; studs: number; venueId: string | undefined; venueName: string | undefined }) {
  const router = useRouter();
  return (
    <View style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <Logo />
      {loading ? (
        <Skeleton height={28} width={64} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${studs} studs${venueName ? ` at ${venueName}` : ""}. See treats.`}
          onPress={() => router.navigate({ pathname: "/treats", params: venueId ? { venue: venueId } : {} })}
          style={{ minHeight: 44, minWidth: 44, justifyContent: "center", alignItems: "flex-end" }}
        >
          <Studs n={studs} />
        </Pressable>
      )}
    </View>
  );
}

/** The last sync failed. With a saved state the screen still works; say it may be old. */
function Offline({ reason, cached }: { reason: string; cached: boolean }) {
  const [busy, setBusy] = useState(false);
  const retry = () => {
    setBusy(true);
    void refresh().then(() => setBusy(false));
  };
  const body = (
    <View style={{ gap: 2 }}>
      <Text size="sm">
        {reason}
        {cached ? " This is what we had last time, so your studs may be out of date." : " You can still play a round for fun."}
      </Text>
      <View style={{ alignItems: "flex-start", marginLeft: -12, marginBottom: -8 }}>
        <TextButton onPress={busy ? undefined : retry}>{busy ? "Trying..." : "Try again"}</TextButton>
      </View>
    </View>
  );
  return cached ? <Note tone="plain">{body}</Note> : <Card>{body}</Card>;
}

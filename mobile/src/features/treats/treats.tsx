import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, AppState, Pressable, ScrollView, View } from "react-native";

import { nope } from "~/lib/haptics";
import { activeVisit, homeVenue, redeem, refresh, useNow, useOffline, usePlayer, type Player, type VenueInfo } from "~/lib/store";
import { usePull } from "~/features/home/use-pull";
import { GoogleButton } from "~/features/me/google-button";
import { ReminderOffer } from "~/features/me/reminder-offer";
import { StudsNotice } from "~/features/me/studs-notice";
import { font, radius, space, useColors } from "~/theme";
import { BrickScene, Button, Card, Chip, formatNumber, Heading, Note, plural, Progress, Screen, Skeleton, Stud, Studs, Text } from "~/ui";

import { Enjoy, OpenCode } from "./open-code";
import { SpendCard } from "./spend-card";

/** how often to ask whether staff have confirmed an open code */
const POLL_MS = 4000;

export function Treats() {
  const player = usePlayer();
  const offline = useOffline();
  const pull = usePull(refresh);
  return (
    <Screen tabs {...pull}>
      {player ? (
        <Menu player={player} />
      ) : offline ? (
        <>
          <Heading>Treats</Heading>
          <Note>{offline}</Note>
          <Button busy={pull.refreshing} onPress={pull.onRefresh}>
            Try again
          </Button>
        </>
      ) : (
        <>
          <Skeleton height={36} width={150} />
          <Skeleton height={130} />
          <Skeleton height={96} />
          <Skeleton height={96} />
          <Skeleton height={96} />
        </>
      )}
    </Screen>
  );
}

/** Cafes to show treats for: where they have studs or have been, the most visited first. */
const cafesOf = (p: Player): VenueInfo[] =>
  Object.entries(p.venues)
    .sort((a, b) => b[1].visits - a[1].visits)
    .flatMap(([id]) => p.venueInfo[id] ?? []);

function Menu({ player }: { player: Player }) {
  const router = useRouter();
  const now = useNow(15_000);
  const offline = useOffline();
  const { venue: asked } = useLocalSearchParams<{ venue?: string }>();

  // a cafe picked by hand or by a link counts until the next check-in: at a table, that cafe is the one to show
  const visitId = activeVisit(player, now)?.id ?? "";
  const [pick, setPick] = useState({ asked, visitId });
  if (pick.asked !== asked) setPick({ asked, visitId });
  const picked = asked && pick.visitId === visitId ? player.venueInfo[asked] : null;
  const venue = picked ?? homeVenue(player, now);

  const cafes = cafesOf(player);
  if (venue && !cafes.includes(venue)) cafes.unshift(venue);

  return (
    <>
      <View style={{ gap: 4 }}>
        <Heading>Treats</Heading>
        <Text size="sm" muted>
          {venue ? "Studs stay at the cafe where you earned them. Pick a treat, then show the code at the counter." : "Swap your studs for real things to eat and drink."}
        </Text>
      </View>
      {offline && <Note tone="plain">{`${offline} This is what we last saw.`}</Note>}
      <StudsNotice />
      {cafes.length > 1 && venue && <CafeSwitch cafes={cafes} player={player} current={venue.venue.id} onPick={(id) => router.setParams({ venue: id })} />}
      {venue ? <Cafe key={venue.venue.id} player={player} venue={venue} now={now} /> : <NoCafe />}
    </>
  );
}

function CafeSwitch({ cafes, player, current, onPick }: { cafes: VenueInfo[]; player: Player; current: string; onPick: (id: string) => void }) {
  const c = useColors();
  return (
    // runs to the screen's edges, so a cut-off chip shows there is more
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -space.page, flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: space.page }}
      accessibilityRole="tablist"
    >
      {cafes.map(({ venue }) => {
        const on = venue.id === current;
        const studs = player.venues[venue.id]?.studs ?? 0;
        return (
          <Pressable
            key={venue.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${venue.name}, ${plural(studs, "stud")}`}
            onPress={() => onPick(venue.id)}
            style={{
              minHeight: 44,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              paddingHorizontal: 14,
              borderRadius: radius.xs,
              borderWidth: 2,
              borderColor: on ? c.action : c.line,
              backgroundColor: on ? c.tintBlue : c.surface,
            }}
          >
            <Text size="sm" weight="semibold" numberOfLines={1} style={{ maxWidth: 170 }}>
              {venue.name}
            </Text>
            <Stud size={12} />
            <Text size="sm" weight="semibold" num>
              {formatNumber(studs)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function Cafe({ player, venue, now }: { player: Player; venue: VenueInfo; now: number }) {
  const { id, name } = venue.venue;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [signIn, setSignIn] = useState(false);
  const studs = player.venues[id]?.studs ?? 0;
  const history = player.ledger.filter((l) => l.venueId === id).slice(0, 8);
  const rewards = venue.venue.rewards.filter((r) => r.active !== false).sort((a, b) => a.cost - b.cost);

  // the server decides when a code is over; until it says so the code stays up
  const open = player.redemptions.find((r) => r.status === "active" && r.venueId === id);
  usePolling(!!open);

  // the code on screen a moment ago: when it turns up used, staff have just confirmed it
  const [watched, setWatched] = useState(open?.id);
  if (open && open.id !== watched) setWatched(open.id);
  const used = player.redemptions.find((r) => r.id === watched && r.status === "used");

  // real cafes ask guests to sign in before a treat, so one person can't swap from many fresh guests
  const mustSignIn = player.account.isGuest && (venue.needsSignIn === true || signIn);

  const swap = async (rewardId: string) => {
    setBusy(rewardId);
    setError(null);
    const r = await redeem(id, rewardId);
    setBusy(null);
    if (r.ok) return;
    nope();
    if (r.need === "signin") setSignIn(true);
    else setError(r.reason);
  };
  const ask = (r: { id: string; name: string; cost: number }) =>
    Alert.alert(`Swap ${r.cost} studs?`, `${r.name} at ${name}. You get a code that works for 10 minutes, so swap when you're ready to show it at the counter.`, [
      { text: "Not yet", style: "cancel" },
      { text: "Swap", onPress: () => void swap(r.id) },
    ]);

  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Heading level={2}>{name}</Heading>
          {venue.demo && <Chip>Demo cafe</Chip>}
        </View>
        <Studs n={studs} large label={`at ${name}`} />
      </View>

      {open ? <OpenCode key={open.id} r={open} demo={venue.demo} /> : used ? <Enjoy r={used} onDone={() => setWatched(undefined)} /> : null}
      {!open && !used && mustSignIn && <SignInFirst google={player.account.google} />}
      {error && <Note>{error}</Note>}

      {rewards.length === 0 ? (
        <Note tone="plain">No treats on the menu here yet. Your studs keep.</Note>
      ) : (
        <View style={{ gap: 12 }}>
          {rewards.map((r) => {
            const short = r.cost - studs;
            const can = short <= 0 && !open && !mustSignIn;
            return (
              <Card key={r.id} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 14 }}>
                <BrickScene width={56} height={48} pad={2} shadow={false} bricks={[{ w: 2, d: 2, tone: r.tone }]} />
                <View style={{ flex: 1, gap: 6 }}>
                  <View>
                    <Text weight="semibold">{r.name}</Text>
                    {!!r.note && (
                      <Text size="xs" muted>
                        {r.note}
                      </Text>
                    )}
                  </View>
                  <Progress value={studs} max={r.cost} label={`${studs} of ${r.cost} studs for ${r.name}`} />
                  <Text size="xs" muted num>
                    {short > 0 ? `${formatNumber(short)} more to go` : "You have enough"}
                  </Text>
                </View>
                <Button
                  size="sm"
                  variant={can ? "yellow" : "ghost"}
                  disabled={!can || (busy !== null && busy !== r.id)}
                  busy={busy === r.id}
                  icon={<Price on={can} />}
                  label={`Swap ${r.cost} studs for ${r.name}`}
                  onPress={() => ask(r)}
                >
                  {formatNumber(r.cost)}
                </Button>
              </Card>
            );
          })}
        </View>
      )}

      <SpendCard player={player} venue={venue} now={now} />
      {!open && <ReminderOffer player={player} />}

      {history.length > 0 && (
        <View style={{ gap: 10 }}>
          <Heading level={3}>Recent studs</Heading>
          <Card style={{ paddingVertical: 4, gap: 0 }}>
            {history.map((h, i) => (
              <Line key={`${h.at}-${i}`} first={i === 0} text={h.reason} n={h.studs} />
            ))}
          </Card>
        </View>
      )}
    </>
  );
}

/** The stud on a price button, with a rim so it shows on yellow. */
function Price({ on }: { on: boolean }) {
  const c = useColors();
  return (
    <View style={{ borderRadius: 999, borderWidth: on ? 1.5 : 0, borderColor: c.onBrick }}>
      <Stud size={14} />
    </View>
  );
}

function Line({ text, n, first }: { text: string; n: number; first: boolean }) {
  const c = useColors();
  return (
    <View accessible style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Text size="sm" style={{ flex: 1 }}>
        {text}
      </Text>
      <Text size="sm" muted={n < 0} num style={{ fontFamily: font.semibold }}>
        {n > 0 ? "+" : ""}
        {formatNumber(n)}
      </Text>
    </View>
  );
}

function SignInFirst({ google }: { google: boolean }) {
  return (
    <Card>
      <Heading level={3}>Sign in to swap studs</Heading>
      <Text size="sm" muted>
        Your studs move to your account and stay yours on any phone. Playing stays free without signing in.
      </Text>
      {google ? <GoogleButton /> : <Text size="sm">Sign-in isn&apos;t switched on yet. Ask the staff.</Text>}
    </Card>
  );
}

function NoCafe() {
  const router = useRouter();
  return (
    <Card style={{ alignItems: "center", gap: 14, paddingVertical: 28 }}>
      <BrickScene
        width={190}
        height={110}
        bricks={[
          { w: 2, d: 2, x: -2.4, tone: "blue" },
          { w: 2, d: 2, tone: "yellow" },
          { w: 2, d: 2, x: 2.4, tone: "coral" },
        ]}
      />
      <Heading level={2} center>
        No studs yet
      </Heading>
      <Text center muted>
        Scan the code on your cafe table, play a game or two, and the treats you can swap for show up here.
      </Text>
      <Button size="lg" onPress={() => router.push("/scan")} style={{ alignSelf: "stretch" }}>
        Scan your table
      </Button>
    </Card>
  );
}

/** While a code is open and on screen, keep asking the server: staff confirm it on their side, and it can run out. */
function usePolling(on: boolean) {
  const focused = useIsFocused();
  useEffect(() => {
    if (!on || !focused) return;
    void refresh();
    const id = setInterval(() => {
      if (AppState.currentState === "active") void refresh();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [on, focused]);
}

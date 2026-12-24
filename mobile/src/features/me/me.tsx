import { useRouter } from "expo-router";
import { Alert, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { gameById } from "@/lib/games";
import { isoWeek, streakOf, STUDS, TIERS, tierFor } from "@/lib/play/economy";
import { usePull } from "~/features/home/use-pull";
import { tap } from "~/lib/haptics";
import { activeVisit, homeVenue, leaveTable, refresh, useNow, useOffline, usePlayer, type Player, type VenueInfo } from "~/lib/store";
import { font, radius, useColors } from "~/theme";
import { Button, Card, formatNumber, Heading, Note, plural, Screen, Skeleton, Studs, Text } from "~/ui";

import { GoogleButton } from "./google-button";
import { NameField } from "./name-field";
import { StudsNotice } from "./studs-notice";

export function Me() {
  const player = usePlayer();
  const offline = useOffline();
  const pull = usePull(refresh);
  return (
    <Screen tabs {...pull}>
      <Heading>You</Heading>
      {offline && <Note tone="plain">{player ? `${offline} This is what we last saw.` : offline}</Note>}
      {player ? (
        <Profile player={player} />
      ) : offline ? (
        <Button busy={pull.refreshing} onPress={pull.onRefresh}>
          Try again
        </Button>
      ) : (
        <>
          <Skeleton height={190} />
          <Skeleton height={260} />
        </>
      )}
      <SettingsLink />
    </Screen>
  );
}

function Profile({ player }: { player: Player }) {
  const now = useNow(60_000);
  const visit = activeVisit(player, now);
  const home = homeVenue(player, now);
  const cafes = Object.entries(player.venues)
    .sort((a, b) => b[1].visits - a[1].visits)
    .flatMap(([id, stats]) => (player.venueInfo[id] ? [{ id, stats, name: player.venueInfo[id].venue.name }] : []));

  return (
    <>
      <StudsNotice />
      <Card style={{ gap: 14 }}>
        <NameField key={player.guestId} saved={player.name} />
        <Account player={player} />
      </Card>
      {home ? <Regular player={player} venue={home} now={now} /> : <FirstVisit />}
      {cafes.length > 1 && <Cafes cafes={cafes} />}
      <RecentGames player={player} />
      {visit && <LeaveTable table={visit.table} />}
    </>
  );
}

function Account({ player }: { player: Player }) {
  const { isGuest, email, google } = player.account;
  if (!isGuest)
    return (
      <Text size="sm" muted>
        Signed in{email ? ` as ${email}` : ""}. Your studs are saved to your account.
      </Text>
    );
  return (
    <>
      <Text size="sm" muted>
        {google
          ? "You're playing as a guest, so your studs are tied to this phone. Sign in with Google to keep them on any phone."
          : "You're playing as a guest, so your studs are tied to this phone. Signing in isn't switched on yet."}
      </Text>
      {google && <GoogleButton />}
    </>
  );
}

/** Tier and weekly streak at the cafe they're at, or go to most. */
function Regular({ player, venue, now }: { player: Player; venue: VenueInfo; now: number }) {
  const c = useColors();
  const stats = player.venues[venue.venue.id];
  const visits = stats?.visits ?? 0;
  const { tier, next } = tierFor(visits);
  const week = isoWeek(now);
  const { streak, freezesLeft } = streakOf(stats?.weeks ?? [], week);
  const wentThisWeek = stats?.weeks.includes(week) ?? false;

  return (
    <Card style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Heading level={3}>{venue.venue.name}</Heading>
          <Text size="sm" muted num>
            {plural(visits, "visit")}
          </Text>
        </View>
        <Studs n={stats?.studs ?? 0} label={`at ${venue.venue.name}`} />
      </View>

      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {TIERS.map((t) => {
            const on = visits >= t.visits;
            return (
              <View
                key={t.name}
                accessible
                accessibilityLabel={`${t.name}, ${t.visits} visits${on ? ", reached" : ""}`}
                style={{ flex: 1, alignItems: "center", paddingVertical: 12, paddingHorizontal: 4, borderRadius: radius.sm, backgroundColor: on ? c.tintYellow : c.sunken }}
              >
                <Text size="sm" weight="semibold" muted={!on} center>
                  {t.name}
                </Text>
                <Text size="xs" muted num center>
                  {t.visits} visits
                </Text>
              </View>
            );
          })}
        </View>
        <Text size="sm" muted num>
          {tier ? `You're a ${tier.name}. ` : ""}
          {next ? `${plural(next.visits - visits, "more visit", "more visits")} to ${next.name}.` : "Top tier. The staff should know your order by now."}
        </Text>
      </View>

      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 12 }}>
          <Text weight="semibold">Weekly streak</Text>
          <Text size="sm" muted num>
            {plural(streak, "week")}, {plural(freezesLeft, "freeze")} left
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 4 }} accessible accessibilityLabel={`${Math.min(streak, 8)} of 8 weeks`}>
          {Array.from({ length: 8 }, (_, i) => (
            <View key={i} style={{ flex: 1, height: 18, borderRadius: 3, overflow: "hidden", backgroundColor: i < streak ? c.coral : c.sunken }}>
              <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 3, backgroundColor: i < streak ? c.coralDeep : c.line }} />
            </View>
          ))}
        </View>
        <Text size="sm" muted num>
          {streak > 0 && (wentThisWeek ? "This week is done. " : "No visit yet this week. ")}
          Visit once a week: 4 weeks earns {STUDS.streak4} studs, 8 weeks earns {STUDS.streak8}. A freeze covers a week you miss.
        </Text>
      </View>
    </Card>
  );
}

function FirstVisit() {
  const router = useRouter();
  return (
    <Card>
      <Heading level={3}>No cafes yet</Heading>
      <Text size="sm" muted>
        Scan the code on a cafe table. Your visits, streak and studs there show up here.
      </Text>
      <Button onPress={() => router.push("/scan")}>Scan your table</Button>
    </Card>
  );
}

/** Every cafe they play at. Studs aren't added up: each cafe's studs only work there. */
function Cafes({ cafes }: { cafes: { id: string; name: string; stats: { studs: number; visits: number } }[] }) {
  const c = useColors();
  const router = useRouter();
  const visits = cafes.reduce((a, v) => a + v.stats.visits, 0);
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 12 }}>
        <Heading level={3}>Your cafes</Heading>
        <Text size="sm" muted num>
          {plural(cafes.length, "cafe")}, {plural(visits, "visit")}
        </Text>
      </View>
      <Card style={{ paddingVertical: 4, gap: 0 }}>
        {cafes.map((v, i) => (
          <Pressable
            key={v.id}
            accessibilityRole="button"
            accessibilityLabel={`${v.name}, ${plural(v.stats.visits, "visit")}, ${plural(v.stats.studs, "stud")}. See treats.`}
            onPress={() => router.navigate({ pathname: "/treats", params: { venue: v.id } })}
            style={{ minHeight: 60, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}
          >
            <View style={{ flex: 1 }}>
              <Text weight="semibold">{v.name}</Text>
              <Text size="xs" muted num>
                {plural(v.stats.visits, "visit")}
              </Text>
            </View>
            <Studs n={v.stats.studs} />
          </Pressable>
        ))}
      </Card>
    </View>
  );
}

function RecentGames({ player }: { player: Player }) {
  const c = useColors();
  if (!player.runs.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <Heading level={3}>Recent games</Heading>
      <Card style={{ paddingVertical: 4, gap: 0 }}>
        {player.runs.slice(0, 8).map((r, i) => (
          <View key={r.id} accessible style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
            <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 8 }}>
              <Text size="sm">{gameById(r.game)?.name ?? r.game}</Text>
              {r.best && (
                <Text size="xs" weight="semibold" muted>
                  Best
                </Text>
              )}
            </View>
            <Text size="sm" num>
              {formatNumber(r.score)}
            </Text>
            {r.studs > 0 && (
              <Text size="sm" num accessibilityLabel={`plus ${r.studs} studs`} style={{ fontFamily: font.semibold, minWidth: 36, textAlign: "right" }}>
                +{r.studs}
              </Text>
            )}
          </View>
        ))}
      </Card>
    </View>
  );
}

function LeaveTable({ table }: { table: string }) {
  return (
    <Button
      variant="ghost"
      onPress={() =>
        Alert.alert(`Leave table ${table}?`, "Your visit ends now, so games stop paying studs. The studs you have are yours.", [
          { text: "Stay", style: "cancel" },
          {
            text: "Leave",
            onPress: () =>
              void leaveTable().then((error) => {
                if (error) Alert.alert("You're still at the table", error);
              }),
          },
        ])
      }
    >
      Leave the table
    </Button>
  );
}

function SettingsLink() {
  const c = useColors();
  const router = useRouter();
  return (
    <Card
      label="Settings"
      onPress={() => {
        tap();
        router.push("/settings");
      }}
      style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 56, paddingVertical: 14 }}
    >
      <Text weight="semibold">Settings</Text>
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={c.muted} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M9 5l7 7-7 7" />
      </Svg>
    </Card>
  );
}

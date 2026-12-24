import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";

import { tierFor } from "@/lib/play/economy";
import { SpendCard } from "~/features/treats/spend-card";
import { refresh, useNow, type Player, type Redemption, type VenueInfo } from "~/lib/store";
import { space } from "~/theme";
import { Card, Chip, CodeCells, formatClock, formatNumber, Heading, plural, Progress, Studs, Text } from "~/ui";

import { treatsFor } from "./treats";

const useOpenTreats = () => {
  const router = useRouter();
  return (venue: string) => router.navigate({ pathname: "/treats", params: { venue } });
};

function Arrow() {
  return (
    <Text size="lg" weight="semibold" muted importantForAccessibility="no" accessibilityElementsHidden>
      →
    </Text>
  );
}

/** A code waiting for staff. It runs out in minutes, so it sits above everything else. */
export function OpenCode({ redemption: r, venue }: { redemption: Redemption; venue: VenueInfo | undefined }) {
  const open = useOpenTreats();
  const left = r.expiresAt - useNow();
  const over = left <= 0;
  useEffect(() => {
    // the server hands the studs back when a code runs out
    if (over) void refresh();
  }, [over]);
  if (over) return null;
  return (
    <Card tint="yellow" onPress={() => open(r.venueId)} label={`Your code for ${r.name} is ${r.code.split("").join(" ")}. Open Treats.`}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
        <Text weight="semibold" style={{ flexShrink: 1 }}>
          {r.name}
        </Text>
        <Text size="sm" num>
          {formatClock(left)} left
        </Text>
      </View>
      <CodeCells code={r.code} label="Code" />
      <Text size="sm">{venue?.demo ? "It's a demo cafe, so you confirm this one yourself in Treats." : `Show this to the staff${venue ? ` at ${venue.venue.name}` : ""}.`}</Text>
    </Card>
  );
}

/** How far the next treat is. */
export function TreatNudge({ venue, studs }: { venue: VenueInfo; studs: number }) {
  const open = useOpenTreats();
  const { ready, next } = treatsFor(venue, studs);
  if (!ready && !next) return null;
  return (
    <Card onPress={() => open(venue.venue.id)} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      <View style={{ flex: 1, gap: 8 }}>
        <Text weight="semibold" num>
          {ready ? `You've got enough studs for ${ready.name}.` : `${formatNumber(next!.cost - studs)} more studs for ${next!.name}.`}
        </Text>
        {next && <Progress value={studs} max={next.cost} label={`Studs toward ${next.name}`} />}
        {ready && next && (
          <Text size="xs" muted num>
            Or save {formatNumber(next.cost - studs)} more for {next.name}.
          </Text>
        )}
      </View>
      <Arrow />
    </Card>
  );
}

/** The spend card with its own clock, so the rest of Home stays still. */
export function SpendRow({ player, venue }: { player: Player; venue: VenueInfo }) {
  const now = useNow(60_000);
  return <SpendCard player={player} venue={venue} now={now} />;
}

export function LeadersRow({ venue }: { venue: VenueInfo }) {
  const router = useRouter();
  return (
    <Card onPress={() => router.navigate("/leaders")} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text weight="semibold">This month&apos;s leaderboard</Text>
        <Text size="sm" muted>
          {venue.board ? `Top players win ${venue.board.prize}.` : `See where you rank at ${venue.venue.name}.`}
        </Text>
      </View>
      <Arrow />
    </Card>
  );
}

/** Every cafe this guest has history with: the reason to go back. */
export function YourCafes({ player }: { player: Player }) {
  const open = useOpenTreats();
  const { width } = useWindowDimensions();
  const cafes = Object.entries(player.venues)
    .sort(([, a], [, b]) => b.visits - a.visits || b.studs - a.studs)
    .flatMap(([id, stats]) => (player.venueInfo[id] ? [{ id, stats, info: player.venueInfo[id] }] : []));
  if (!cafes.length) return null;
  const page = width - space.page * 2;
  // one cafe fills the row; with more, the next card peeks in to show there is something to swipe to
  const cardWidth = cafes.length === 1 ? page : Math.min(280, page * 0.78);
  return (
    <View style={{ gap: 12 }}>
      <Heading level={2}>Your cafes</Heading>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // cards slide under the page gutters; the extra height leaves room for their shadows
        style={{ marginHorizontal: -space.page, marginBottom: -12 }}
        contentContainerStyle={{ paddingHorizontal: space.page, paddingBottom: 12, gap: space.gap }}
      >
        {cafes.map(({ id, stats, info }) => {
          const { tier, next: nextTier } = tierFor(stats.visits);
          const { ready, next } = treatsFor(info, stats.studs);
          return (
            <Card key={id} onPress={() => open(id)} style={{ width: cardWidth, justifyContent: "space-between", gap: 14 }}>
              <View style={{ gap: 2 }}>
                <Text weight="semibold" size="lg" numberOfLines={2}>
                  {info.venue.name}
                </Text>
                {!!info.venue.area && (
                  <Text size="sm" muted numberOfLines={1}>
                    {info.venue.area}
                  </Text>
                )}
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <Studs n={stats.studs} />
                {tier ? (
                  <Chip tone="blue">{tier.name}</Chip>
                ) : (
                  nextTier && (
                    <Text size="xs" muted num>
                      {plural(nextTier.visits - stats.visits, "more visit", "more visits")} to {nextTier.name}
                    </Text>
                  )
                )}
              </View>
              {(ready || next) && (
                <Text size="sm" num>
                  {ready ? `Enough for ${ready.name}.` : `${formatNumber(next!.cost - stats.studs)} more for ${next!.name}.`}
                </Text>
              )}
            </Card>
          );
        })}
      </ScrollView>
    </View>
  );
}

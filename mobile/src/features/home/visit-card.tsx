import { useRouter } from "expo-router";
import { View } from "react-native";

import { tierFor, VISIT_MS } from "@/lib/play/economy";
import { DEMO_TABLE } from "~/lib/config";
import { useNow, type Player, type VenueInfo, type Visit } from "~/lib/store";
import { radius, useColors } from "~/theme";
import { BrickScene, Button, Card, Chip, formatLeft, formatNumber, Heading, plural, Progress, Text, TextButton } from "~/ui";

/** Not at a table: the way in is the QR scan. */
export function ScanCard({ player }: { player: Player | null }) {
  const router = useRouter();
  const known = !!player && Object.keys(player.venues).length > 0;
  return (
    <Card style={{ gap: 12, paddingBottom: 8 }}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1, gap: 12 }}>
          <Chip>Playing for fun</Chip>
          <Heading>{known ? (player.name ? `Back for more, ${player.name}?` : "Back for more?") : "Scan your table, earn studs"}</Heading>
        </View>
        <BrickScene
          width={76}
          height={80}
          camera={{ scale: 18 }}
          shadow={false}
          pad={0}
          bricks={[
            { w: 3, d: 2, tone: "coral", studs: false },
            { w: 3, d: 2, tone: "yellow", y: 1.2, studs: false },
            { w: 3, d: 2, tone: "blue", y: 2.4 },
          ]}
        />
      </View>
      <Text muted>
        {known
          ? "Scan the QR on your table and every game you finish earns studs again."
          : "Every game you finish at a cafe earns studs. The cafe swaps them for real treats."}
      </Text>
      <Button size="lg" onPress={() => router.push("/scan")} style={{ marginTop: 4 }}>
        Scan your table
      </Button>
      <TextButton onPress={() => router.push({ pathname: "/t/[code]", params: { code: DEMO_TABLE } })}>Try the demo table</TextButton>
    </Card>
  );
}

function TimeLeft({ until }: { until: number }) {
  const now = useNow(30_000);
  return (
    <Text size="sm" muted num>
      {formatLeft(Math.min(VISIT_MS, until - now))} left
    </Text>
  );
}

/** At a table: where you are, how long you have, and what games still pay. */
export function VisitCard({ player, visit, venue }: { player: Player; visit: Visit; venue: VenueInfo }) {
  const router = useRouter();
  const c = useColors();
  const visits = player.venues[visit.venueId]?.visits ?? 0;
  const { tier, next } = tierFor(visits);
  const cap = venue.earning.playCapPerVisit;
  const left = Math.max(0, cap - visit.playEarned);
  const line = [
    `Table ${visit.table.slice(venue.venue.prefix.length)}`,
    tier?.name,
    next && `${plural(next.visits - visits, "more visit", "more visits")} to ${next.name}`,
  ].filter(Boolean);

  return (
    <Card style={{ gap: 12, paddingBottom: 8 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Chip tone="blue">At the table</Chip>
        <TimeLeft until={visit.expiresAt} />
      </View>
      <View style={{ gap: 4 }}>
        <Heading>{venue.venue.name}</Heading>
        <Text size="sm" muted num>
          {line.join(" · ")}
        </Text>
      </View>
      {visit.verified === false ? (
        <View style={{ gap: 12, padding: 14, borderRadius: radius.sm, backgroundColor: c.tintCoral }}>
          <Text size="sm">Games here don&apos;t pay studs yet, because we couldn&apos;t check you&apos;re at the cafe. Turn on location and scan your table again.</Text>
          <Button size="sm" onPress={() => router.push("/scan")} style={{ alignSelf: "flex-start" }}>
            Scan again
          </Button>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Progress value={visit.playEarned} max={cap} label="Studs earned from games this visit" />
          {left > 0 ? (
            <Text size="sm" muted>
              <Text size="sm" weight="semibold" num>
                {formatNumber(left)}
              </Text>{" "}
              more studs to earn from games this visit.
            </Text>
          ) : (
            <Text size="sm" muted>
              You&apos;ve earned every stud from games this visit.
              {venue.earning.personalBest > 0 ? " Personal bests still pay." : ""}
            </Text>
          )}
        </View>
      )}
      <TextButton onPress={() => router.push("/scan")}>Moved tables? Scan the new one</TextButton>
    </Card>
  );
}

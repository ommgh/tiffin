import { View } from "react-native";

import { activeVisit, type Player, type VenueInfo } from "~/lib/store";
import { font, radius, useColors } from "~/theme";
import { Card, Chip, Heading, plural, Progress, rupees, Text } from "~/ui";

/**
  The guest's spend card at a cafe: bills fill it across visits and a full card is a treat.
  It sits apart from studs on purpose, so spend never reads as buying studs.
*/
export function SpendCard({ player, venue, now }: { player: Player; venue: VenueInfo; now: number }) {
  const rules = venue.spendCard;
  if (!rules) return null;
  const id = venue.venue.id;
  const card = player.spend?.[id];
  // a guest with no card yet sees the head start a first bill gives them
  const progress = card?.progress ?? rules.headStart;
  const fresh = (card?.progress ?? null) === null;
  const visit = activeVisit(player, now);
  const here = visit?.venueId === id ? visit : null;

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <Chip tone="coral">Spend card</Chip>
        {!!card?.completed && (
          <Text size="xs" muted num>
            {plural(card.completed, "card")} filled
          </Text>
        )}
      </View>
      <View style={{ gap: 4 }}>
        <Heading level={3}>{rules.reward} when you fill it</Heading>
        <Text size="sm" muted num>
          {rupees(progress)} of {rupees(rules.threshold)}
          {fresh && rules.headStart > 0 ? `, with a ${rupees(rules.headStart)} head start from us` : `, ${rupees(Math.max(0, rules.threshold - progress))} to go`}
        </Text>
      </View>
      <Progress value={progress} max={rules.threshold} label={`${rupees(progress)} of ${rupees(rules.threshold)} spent`} />
      {here && here.verified !== false && !here.billed && here.billCode ? (
        <BillCode code={here.billCode} />
      ) : (
        <Text size="sm" muted>
          {!here
            ? "Scan your table when you visit, then show the code when you pay."
            : here.verified === false
              ? "Check in with location on to add today's bill."
              : here.billed
                ? "Today's bill is on your card."
                : "Scan your table again to get today's bill code."}
        </Text>
      )}
      {rules.expiryDays > 0 && (
        <Text size="xs" muted>
          The card starts again if you don&apos;t visit for {rules.expiryDays} days.
        </Text>
      )}
    </Card>
  );
}

function BillCode({ code }: { code: string }) {
  const c = useColors();
  return (
    <View
      accessible
      accessibilityLabel={`Bill code ${code.split("").join(" ")}. Show this when you pay, and staff add your bill.`}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.sunken, borderRadius: radius.sm, padding: 12 }}
    >
      <Text size="sm" style={{ flex: 1 }}>
        Show this when you pay, and staff add your bill.
      </Text>
      <Text allowFontScaling={false} style={{ fontFamily: font.mono, fontSize: 28, lineHeight: 34, letterSpacing: 5 }}>
        {code}
      </Text>
    </View>
  );
}

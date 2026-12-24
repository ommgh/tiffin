import { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";

import { BRICK_H } from "@/components/bricks/geometry";
import { cheer } from "~/lib/haptics";
import { cancelRedemption, confirmDemoRedemption, useNow, useOffline, useSettings, type Redemption } from "~/lib/store";
import { BrickScene, Button, Card, Chip, CodeCells, formatClock, Heading, Note, Text } from "~/ui";

/** The code to show at the counter, with its time left. */
export function OpenCode({ r, demo }: { r: Redemption; demo: boolean }) {
  const now = useNow(1000);
  const offline = useOffline();
  const { reducedMotion } = useSettings();
  const [busy, setBusy] = useState<"cancel" | "confirm" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const left = r.expiresAt - now;

  const run = async (what: "cancel" | "confirm") => {
    setBusy(what);
    setError(await (what === "cancel" ? cancelRedemption(r.id) : confirmDemoRedemption(r.id)));
    setBusy(null);
  };

  return (
    <Animated.View entering={reducedMotion ? undefined : FadeInDown.duration(220)}>
      <Card style={{ alignItems: "center", gap: 14, paddingVertical: 22 }}>
        <Chip tone="yellow">Show this at the counter</Chip>
        <Heading level={2} center>
          {r.name}
        </Heading>
        <View style={{ opacity: left > 0 ? 1 : 0.4 }}>
          <CodeCells code={r.code} label="Code" />
        </View>
        {left > 0 ? (
          <Text size="sm" muted center num>
            Valid for {formatClock(left)}. If nobody confirms it, your studs come back.
          </Text>
        ) : (
          <Text size="sm" center>
            {offline ? "Time's up. Your studs come back once you're online." : "Time's up. Bringing your studs back…"}
          </Text>
        )}
        {error && <Note>{error}</Note>}
        {left > 0 && (
          <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
            <Button size="sm" variant="ghost" style={{ flex: 1 }} busy={busy === "cancel"} disabled={busy === "confirm"} onPress={() => void run("cancel")} label="Cancel this swap and get your studs back">
              Cancel
            </Button>
            {demo && (
              <Button size="sm" style={{ flex: 1 }} busy={busy === "confirm"} disabled={busy === "cancel"} onPress={() => void run("confirm")} label="Confirm as the staff would, demo cafe only">
                Confirm (demo)
              </Button>
            )}
          </View>
        )}
        {demo && left > 0 && (
          <Text size="xs" muted center>
            At a real cafe the staff confirm it.
          </Text>
        )}
      </Card>
    </Animated.View>
  );
}

/** The moment staff confirm a code. */
export function Enjoy({ r, onDone }: { r: Redemption; onDone: () => void }) {
  const { reducedMotion } = useSettings();
  useEffect(() => cheer(), []);
  return (
    <Animated.View entering={reducedMotion ? undefined : ZoomIn.springify().damping(16)} accessibilityLiveRegion="polite">
      <Card tint="yellow" style={{ alignItems: "center", gap: 12, paddingVertical: 22 }}>
        <BrickScene
          width={150}
          height={96}
          shadow={false}
          bricks={[
            { w: 4, d: 2, tone: "coral" },
            { w: 2, d: 2, y: BRICK_H, tone: "yellow" },
          ]}
        />
        <Heading level={2} center>
          Enjoy your {r.name}
        </Heading>
        <Text size="sm" center>
          Confirmed. You earned this one.
        </Text>
        <Button variant="yellow" onPress={onDone} style={{ alignSelf: "stretch" }}>
          Done
        </Button>
      </Card>
    </Animated.View>
  );
}

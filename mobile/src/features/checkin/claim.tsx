import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { claimHandoff } from "~/lib/account";
import { cheer, nope } from "~/lib/haptics";
import { getPlayer, refresh } from "~/lib/store";
import { Button, Heading, Logo, plural, Screen, Skeleton, Studs, Text, TextButton } from "~/ui";

import { useBackHome, useGoHome } from "./go-home";

type Phase = { at: "moving" } | { at: "done"; studs: number; cafes: number } | { at: "failed"; reason: string };

const NO_TOKEN = "That link is missing its last bit. Open Tiffin in your browser and tap the button there again.";

/** Opened from the web app: brings that browser's studs into this phone's app. */
export function Claim({ token }: { token: string | null }) {
  const goHome = useGoHome();
  useBackHome(goHome);
  const [phase, setPhase] = useState<Phase>(token ? { at: "moving" } : { at: "failed", reason: NO_TOKEN });
  const started = useRef(false);

  const move = async (t: string) => {
    const reason = await claimHandoff(t);
    if (reason) {
      nope();
      // an answer lost on the way back can still have moved them
      void refresh();
      return setPhase({ at: "failed", reason });
    }
    cheer();
    const cafes = Object.values(getPlayer()?.venues ?? {}).filter((v) => v.studs > 0);
    setPhase({ at: "done", studs: cafes.reduce((n, v) => n + v.studs, 0), cafes: cafes.length });
  };

  // a claim link works once, so never send it twice
  useEffect(() => {
    if (started.current || !token) return;
    started.current = true;
    void move(token);
  }, [token]);

  const retry = () => {
    if (!token) return;
    setPhase({ at: "moving" });
    void move(token);
  };

  return (
    <Screen>
      <Logo />
      <View accessibilityLiveRegion="polite" style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }}>
        {phase.at === "moving" ? (
          <>
            <Heading center>Moving your studs in.</Heading>
            <Text muted center>
              Bringing over what you earned in the browser. Hang on a second.
            </Text>
            <Skeleton height={42} width={150} />
          </>
        ) : phase.at === "done" ? (
          <>
            <Heading center>All here.</Heading>
            <View>
              <Studs n={phase.studs} large />
            </View>
            <Text muted center>
              {phase.cafes > 1
                ? `That's your total across ${plural(phase.cafes, "cafe")}. Each cafe's studs are spent at that cafe.`
                : phase.cafes
                  ? "That's your new balance. Your streak, visits and bests came along too."
                  : "Your visits and bests came along. Finish a game at a table to earn your first studs."}
            </Text>
          </>
        ) : (
          <>
            <Heading center>Your studs didn&apos;t move.</Heading>
            <Text muted center>
              {phase.reason}
            </Text>
          </>
        )}
      </View>
      {phase.at === "failed" && token ? (
        <View style={{ gap: 10 }}>
          <Button size="lg" onPress={retry}>
            Try again
          </Button>
          <TextButton onPress={goHome}>Go to the games</TextButton>
        </View>
      ) : (
        <Button size="lg" busy={phase.at === "moving"} onPress={goHome}>
          {phase.at === "moving" ? "Moving" : "Go to the games"}
        </Button>
      )}
    </Screen>
  );
}

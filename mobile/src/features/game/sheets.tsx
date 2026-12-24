import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Game } from "@/lib/games";
import type { GameResult } from "@/games/core/types";
import type { RunOutcome } from "~/lib/store";
import { Button, Heading, ModeChip, Note, Stud, Text, TextButton } from "~/ui";
import { GameArt, artColors } from "~/ui/game-art";
import { radius, useColors } from "~/theme";

/** The card every sheet sits on. It scrolls inside itself when the phone is short or the text is large. */
function SheetCard({ children, still }: { children: ReactNode; still: boolean }) {
  const c = useColors();
  const i = useSafeAreaInsets();
  return (
    <Animated.View
      entering={still ? undefined : FadeInDown.duration(280)}
      accessibilityViewIsModal
      style={{ flexShrink: 1, marginHorizontal: 12, marginBottom: Math.max(i.bottom, 12), backgroundColor: c.surface, borderRadius: radius.sm, boxShadow: c.lift }}
    >
      <ScrollView bounces={false} style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 20, gap: 12 }} showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
    </Animated.View>
  );
}

/** A sheet over the dimmed game. */
function OverGame({ children, still }: { children: ReactNode; still: boolean }) {
  const i = useSafeAreaInsets();
  return (
    <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, justifyContent: "flex-end", paddingTop: i.top + 12, backgroundColor: "rgba(20,21,25,0.32)" }}>
      <SheetCard still={still}>{children}</SheetCard>
    </View>
  );
}

/** The full-screen intro. It covers the web view while the game loads. */
export function IntroSheet({
  game,
  best,
  loading,
  starting,
  practice,
  still,
  onPlay,
  onLeave,
  onScan,
}: {
  game: Game;
  best: number | undefined;
  loading: boolean;
  starting: boolean;
  practice: boolean;
  still: boolean;
  onPlay: () => void;
  onLeave: () => void;
  onScan: () => void;
}) {
  const c = useColors();
  return (
    <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: c.ground }}>
      <View style={{ flex: 1, minHeight: 120, marginBottom: -24, backgroundColor: artColors(game.id)[1] }}>
        <GameArt id={game.id} width="100%" height="100%" />
      </View>
      <SheetCard still={still}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ModeChip mode={game.mode} />
          <Text size="xs" muted>
            {game.players}
          </Text>
        </View>
        <Heading>{game.name}</Heading>
        <Text muted>{game.howTo}</Text>
        {best !== undefined && (
          <Text size="sm" weight="semibold" num>
            Your best: {best}
          </Text>
        )}
        <Button size="lg" onPress={onPlay} disabled={loading} busy={starting}>
          {loading ? "Loading" : starting ? "Starting" : "Play"}
        </Button>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: practice ? "space-between" : "center", marginHorizontal: -12, marginBottom: -10 }}>
          <TextButton onPress={onLeave}>All games</TextButton>
          {practice && (
            <TextButton onPress={onScan} color={c.focus}>
              At a cafe? Scan to earn studs
            </TextButton>
          )}
        </View>
      </SheetCard>
    </View>
  );
}

export function PausedSheet({ board, still, onResume, onLeave }: { board: boolean; still: boolean; onResume: () => void; onLeave: () => void }) {
  return (
    <OverGame still={still}>
      <Heading>{board ? "Leave the game?" : "Paused"}</Heading>
      <Text muted>{board ? "This round ends for everyone if you quit." : "Your round is waiting."}</Text>
      <Button size="lg" onPress={onResume}>
        Keep playing
      </Button>
      <Button variant="ghost" onPress={onLeave}>
        Quit to games
      </Button>
    </OverGame>
  );
}

/** A plain message with one way out: the cafe switched this game off, or it isn't in this version. */
export function ClosedSheet({ game, line, onLeave }: { game: Game | null; line: string; onLeave: () => void }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.ground, justifyContent: "flex-end" }}>
      <SheetCard still>
        {game && <ModeChip mode={game.mode} />}
        <Heading>{game?.name ?? "No such game"}</Heading>
        <Text muted>{line}</Text>
        <Button size="lg" onPress={onLeave}>
          Back to games
        </Button>
      </SheetCard>
    </View>
  );
}

export type End = { result: GameResult; out: RunOutcome };

/** The score, what it earned, and what to do next. The score is the server's own when it checked the run. */
export function ResultSheet({
  end,
  best,
  visitOn,
  busy,
  still,
  onAgain,
  onLeave,
  onTreats,
  onScan,
}: {
  end: End;
  best: number | undefined;
  visitOn: boolean;
  busy: boolean;
  still: boolean;
  onAgain: () => void;
  onLeave: () => void;
  onTreats: () => void;
  onScan: () => void;
}) {
  const c = useColors();
  const { result, out } = end;
  const total = out.awards.reduce((a, b) => a + b.studs, 0);
  const duo = result.won !== undefined;
  const pop = still ? undefined : ZoomIn.springify().damping(14).stiffness(220);
  const lead = out.isBest ? (out.prevBest !== null ? `Up from ${out.prevBest}.` : "First score on the board.") : `Your best is ${best ?? result.score}.`;
  return (
    <OverGame still={still}>
      {duo ? (
        <Animated.View entering={pop}>
          <Heading>{result.line ?? "Good game"}</Heading>
        </Animated.View>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "flex-end", flexWrap: "wrap", columnGap: 10 }}>
          <Animated.View entering={pop}>
            <Text num weight="semibold" maxFontSizeMultiplier={1.2} style={{ fontSize: 68, lineHeight: 72, letterSpacing: -3 }}>
              {result.score}
            </Text>
          </Animated.View>
          <Text size="lg" weight="semibold" muted style={{ paddingBottom: 9 }}>
            {result.unit ?? "points"}
          </Text>
          {out.isBest && (
            <Animated.View entering={pop} style={{ marginLeft: "auto", marginBottom: 12, borderRadius: radius.xs, backgroundColor: c.yellow, paddingHorizontal: 8, paddingTop: 4, paddingBottom: 6, boxShadow: `inset 0px -2px 0px 0px ${c.yellowDeep}` }}>
              <Text size="xs" weight="semibold" color={c.onBrick} style={{ letterSpacing: 0.7, textTransform: "uppercase" }}>
                New best
              </Text>
            </Animated.View>
          )}
        </View>
      )}
      {!duo && (
        <Text size="sm" muted num>
          {lead} {result.line ?? ""}
        </Text>
      )}

      {out.awards.length > 0 ? (
        <Note tone="yellow">
          <View style={{ gap: 4 }}>
            {out.awards.map((a, i) => (
              <Animated.View key={i} entering={still ? undefined : FadeInDown.delay(150 + i * 120).duration(260)} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                <Text size="sm" style={{ flexShrink: 1 }}>
                  {a.reason}
                </Text>
                <Text size="sm" weight="semibold" num>
                  +{a.studs}
                </Text>
              </Animated.View>
            ))}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.line }}>
              <Stud />
              <Text size="sm" weight="semibold" style={{ flex: 1 }}>
                Studs earned
              </Text>
              <Text size="sm" weight="semibold" num>
                +{total}
              </Text>
            </View>
          </View>
        </Note>
      ) : out.error || out.notice ? (
        <Note>{out.error ?? out.notice ?? ""}</Note>
      ) : out.practice ? (
        <Note tone="plain">
          <Text size="sm" muted>
            Practice round, so no studs this time.{" "}
            <Text size="sm" weight="semibold" color={c.focus} accessibilityRole="link" onPress={onScan}>
              Scan a table&apos;s QR code
            </Text>{" "}
            to earn them.
          </Text>
        </Note>
      ) : (
        <Note tone="plain">
          <Text size="sm" muted>
            {visitOn ? "You've hit this visit's stud limit for games. Beat your best to earn more." : "No studs this round."}
          </Text>
        </Note>
      )}

      <Button size="lg" onPress={onAgain} busy={busy}>
        Play again
      </Button>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button variant="ghost" onPress={onLeave} style={{ flex: 1 }}>
          All games
        </Button>
        <Button variant="yellow" onPress={onTreats} style={{ flex: 1 }}>
          Treats
        </Button>
      </View>
    </OverGame>
  );
}

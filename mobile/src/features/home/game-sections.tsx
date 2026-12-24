import { useRouter } from "expo-router";
import { Pressable, useWindowDimensions, View } from "react-native";

import { games, type Game, type Mode } from "@/lib/games";
import { radius, space, useColors } from "~/theme";
import { formatNumber, Heading, ModeChip, Text } from "~/ui";
import { artColors, GameArt } from "~/ui/game-art";

const SECTIONS: { mode: Mode; title: string; note: string }[] = [
  { mode: "solo", title: "Solo", note: "Quick rounds, one thumb" },
  { mode: "duo", title: "Duo", note: "One phone, two players" },
  { mode: "group", title: "Group", note: "Pass the phone round the table" },
];

/** The games by mode. Takes no clock, so the cover art is only drawn again when a score or the menu changes. */
export function GameSections({ bests, off }: { bests: Record<string, number> | undefined; off: string[] | undefined }) {
  const { width } = useWindowDimensions();
  const cols = width >= 600 ? 4 : 2;
  const tile = Math.floor((width - space.page * 2 - space.gap * (cols - 1)) / cols);
  return SECTIONS.map((s) => {
    const list = games.filter((g) => g.mode === s.mode && !off?.includes(g.id));
    if (!list.length) return null;
    return (
      <View key={s.mode} style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 12 }}>
          <Heading level={2}>{s.title}</Heading>
          <Text size="sm" muted>
            {s.note}
          </Text>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.gap }}>
          {list.map((g) => (
            <GameTile key={g.id} game={g} best={bests?.[g.id]} width={tile} />
          ))}
        </View>
      </View>
    );
  });
}

function GameTile({ game: g, best, width }: { game: Game; best: number | undefined; width: number }) {
  const router = useRouter();
  const c = useColors();
  const height = Math.round(width * 0.6);
  // duo and group games have no personal score to beat
  const score = g.mode === "solo" && best !== undefined ? `Best ${formatNumber(best)}` : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${g.name}, ${g.mode}, ${score ?? g.players}`}
      accessibilityHint={g.blurb}
      onPress={() => router.push({ pathname: "/play/[game]", params: { game: g.id } })}
      style={({ pressed }) => ({
        width,
        borderRadius: radius.md,
        backgroundColor: c.surface,
        boxShadow: c.lift,
        transform: pressed ? [{ translateY: 2 }, { scale: 0.99 }] : [],
      })}
    >
      <View style={{ height, overflow: "hidden", borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, backgroundColor: artColors(g.id)[0] }}>
        <GameArt id={g.id} width={width} height={height} />
      </View>
      <View style={{ flexGrow: 1, justifyContent: "space-between", gap: 6, padding: 12, paddingTop: 10 }}>
        <Text weight="semibold">{g.name}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
          <ModeChip mode={g.mode} />
          <Text size="xs" muted num>
            {score ?? g.players.replace("to 4 players", "to 4")}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

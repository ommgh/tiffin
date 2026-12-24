import { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";

import { Button, Stud, Text } from "~/ui";
import { radius, useColors } from "~/theme";

import type { GameMeta } from "./types";

/** Sits over the game: pause or quit, the live score, and whether this round pays studs. Touches between them reach the game. */
export function Hud({ meta, score, earning, top, reducedMotion, onPause }: { meta: GameMeta; score: number; earning: boolean; top: number; reducedMotion: boolean; onPause: () => void }) {
  const c = useColors();
  const board = meta.kind === "react";
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: Math.max(top, 12), paddingHorizontal: 16, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
      <Button variant="ghost" size="sm" label={board ? "Quit" : "Pause"} onPress={onPause}>
        <Svg width={18} height={18} viewBox="0 0 24 24">
          {board ? (
            <Path d="M6 6l12 12M18 6L6 18" stroke={c.ink} strokeWidth={2.6} strokeLinecap="round" />
          ) : (
            <>
              <Rect x={6} y={4} width={4} height={16} rx={1} fill={c.ink} />
              <Rect x={14} y={4} width={4} height={16} rx={1} fill={c.ink} />
            </>
          )}
        </Svg>
      </Button>
      {!meta.hideScore && <Score value={score} label={meta.scoreLabel} still={reducedMotion} />}
      <View
        accessible
        accessibilityLabel={earning ? "Earning studs at your table" : "Practice: no studs"}
        style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 4, paddingLeft: 6, paddingRight: 12, borderRadius: radius.lg, backgroundColor: c.tintYellow, opacity: 0.92 }}
      >
        <Stud />
        <Text size="sm" weight="semibold" maxFontSizeMultiplier={1.2}>
          {earning ? "On" : "Practice"}
        </Text>
      </View>
    </View>
  );
}

/** White with a soft shadow, because it sits on the game's own scene. */
const onScene = { color: "#ffffff", textShadowColor: "rgba(0,0,0,0.4)", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 } as const;

function Score({ value, label, still }: { value: number; label: string; still: boolean }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (value && !still) scale.set(withSequence(withTiming(1.18, { duration: 80 }), withTiming(1, { duration: 140 })));
  }, [value, still, scale]);
  const bump = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <View pointerEvents="none" accessible accessibilityLabel={`${value} ${label}`} style={{ alignItems: "center" }}>
      <Animated.View style={bump}>
        <Text num weight="semibold" allowFontScaling={false} style={[onScene, { fontSize: 48, lineHeight: 50, letterSpacing: -1.9 }]}>
          {value}
        </Text>
      </Animated.View>
      <Text weight="semibold" allowFontScaling={false} style={[onScene, { fontSize: 12, lineHeight: 16, letterSpacing: 0.7, textTransform: "uppercase" }]}>
        {label}
      </Text>
    </View>
  );
}

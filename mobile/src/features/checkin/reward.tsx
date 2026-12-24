import { useEffect } from "react";
import { View } from "react-native";
import Animated, { cancelAnimation, Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from "react-native-reanimated";

import { useSettings } from "~/lib/store";
import { BrickScene, Stud, Studs, Text } from "~/ui";

/** The check-in stack: three bricks with the table number on top. Lands with a small bounce. */
export function TableStack({ number }: { number: string }) {
  const { reducedMotion } = useSettings();
  const t = useSharedValue(reducedMotion ? 1 : 0);
  useEffect(() => {
    if (!reducedMotion) t.set(withSpring(1, { damping: 11, stiffness: 170 }));
    return () => cancelAnimation(t);
  }, [t, reducedMotion]);
  const drop = useAnimatedStyle(() => ({ opacity: Math.min(1, t.get() * 3), transform: [{ translateY: (1 - t.get()) * -70 }] }));
  return (
    <Animated.View style={drop}>
      <BrickScene
        width={210}
        height={164}
        camera={{ scale: 26 }}
        bricks={[
          { w: 4, d: 2, tone: "coral" },
          { w: 4, d: 2, tone: "yellow", y: 1.2 },
          { w: 4, d: 2, tone: "blue", y: 2.4, imprint: number },
        ]}
        imprintSize={number.length > 3 ? 56 : 80}
        title={`Table ${number}`}
      />
    </Animated.View>
  );
}

const PIECES = 12;

/** "+20" with a handful of studs flying out from behind it. */
export function StudBurst({ total, reasons }: { total: number; reasons: string }) {
  const { reducedMotion } = useSettings();
  const pop = useSharedValue(reducedMotion ? 1 : 0);
  const fly = useSharedValue(0);
  useEffect(() => {
    if (!reducedMotion) {
      pop.set(withDelay(320, withSpring(1, { damping: 9, stiffness: 190 })));
      fly.set(withDelay(360, withTiming(1, { duration: 950, easing: Easing.out(Easing.cubic) })));
    }
    return () => {
      cancelAnimation(pop);
      cancelAnimation(fly);
    };
  }, [pop, fly, reducedMotion]);
  const grow = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.get() * 2), transform: [{ scale: 0.6 + pop.get() * 0.4 }] }));
  return (
    <View style={{ alignItems: "center", gap: 8 }}>
      <View style={{ alignItems: "center", justifyContent: "center" }}>
        {!reducedMotion && Array.from({ length: PIECES }, (_, i) => <Piece key={i} i={i} t={fly} />)}
        <Animated.View style={grow}>
          <Studs n={total} plus large label="earned" />
        </Animated.View>
      </View>
      <Text size="sm" muted center>
        {reasons}.
      </Text>
    </View>
  );
}

function Piece({ i, t }: { i: number; t: SharedValue<number> }) {
  const angle = (i / PIECES) * Math.PI * 2;
  const reach = i % 2 ? 96 : 68;
  const style = useAnimatedStyle(() => {
    const v = t.get();
    return {
      opacity: interpolate(v, [0, 0.08, 0.6, 1], [0, 1, 1, 0]),
      // out from the middle, then falling a little at the end
      transform: [{ translateX: Math.cos(angle) * reach * v }, { translateY: Math.sin(angle) * reach * 0.6 * v + 34 * v * v }, { scale: 1 - v * 0.4 }],
    };
  });
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[{ position: "absolute" }, style]}>
      <Stud size={i % 3 ? 12 : 16} />
    </Animated.View>
  );
}

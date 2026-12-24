import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { tap } from "~/lib/haptics";
import { radius, useColors } from "~/theme";

const PATHS = {
  close: "M6 6l12 12M18 6L6 18",
  back: "M15 5l-7 7 7 7",
  torch: "M13 3L5 13.5h6L10 21l8-10.5h-6L13 3z",
};

/** A small square brick with an icon, for the corners of a screen. */
export function IconButton({ icon, label, onPress, on }: { icon: keyof typeof PATHS; label: string; onPress: () => void; on?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole={on === undefined ? "button" : "switch"}
      accessibilityLabel={label}
      accessibilityState={on === undefined ? undefined : { checked: on }}
      onPressIn={tap}
      onPress={onPress}
      hitSlop={4}
    >
      {({ pressed }) => (
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: radius.xs,
            borderBottomWidth: pressed ? 1 : 3,
            borderBottomColor: on ? c.yellowDeep : c.line,
            backgroundColor: on ? c.yellow : c.surface,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Svg width={24} height={24} viewBox="0 0 24 24" fill={on ? c.onBrick : "none"} stroke={on ? c.onBrick : c.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <Path d={PATHS[icon]} />
          </Svg>
        </View>
      )}
    </Pressable>
  );
}

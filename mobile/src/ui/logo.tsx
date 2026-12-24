import { View } from "react-native";
import Svg, { Rect } from "react-native-svg";

import { font } from "~/theme";

import { Text } from "./text";

/** The Tiffin mark: three stacked brick tiers, blue with two studs on top. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Rect x="17" y="7" width="10" height="8" rx="2.5" fill="#2a62e0" />
      <Rect x="37" y="7" width="10" height="8" rx="2.5" fill="#2a62e0" />
      <Rect x="17" y="7" width="10" height="6" rx="2.5" fill="#5b97ff" />
      <Rect x="37" y="7" width="10" height="6" rx="2.5" fill="#5b97ff" />
      <Rect x="8" y="13" width="48" height="14" rx="3" fill="#2a62e0" />
      <Rect x="8" y="13" width="48" height="11" rx="3" fill="#5b97ff" />
      <Rect x="8" y="29" width="48" height="14" rx="3" fill="#e9a93a" />
      <Rect x="8" y="29" width="48" height="11" rx="3" fill="#ffd16b" />
      <Rect x="8" y="45" width="48" height="14" rx="3" fill="#e04a5a" />
      <Rect x="8" y="45" width="48" height="11" rx="3" fill="#ff6b77" />
    </Svg>
  );
}

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Tiffin" style={{ flexDirection: "row", alignItems: "center", gap: size * 0.32 }}>
      <Mark size={size * 1.25} />
      <Text allowFontScaling={false} style={{ fontFamily: font.heading, fontSize: size * 0.9, lineHeight: size * 1.2 }}>
        tiffin
      </Text>
    </View>
  );
}

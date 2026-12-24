import { Text as RNText, type TextProps } from "react-native";

import { font, useColors } from "~/theme";

type Props = TextProps & {
  /** defaults to ink */
  color?: string;
  /** centre the text */
  center?: boolean;
};

const HEADING = { 1: [28, 32], 2: [20, 25], 3: [16, 21] } as const;

/** Page titles and section headings: Bungee, caps by design. Level 1 is the page title. */
export function Heading({ level = 1, color, center, style, ...rest }: Props & { level?: 1 | 2 | 3 }) {
  const c = useColors();
  const [fontSize, lineHeight] = HEADING[level];
  return (
    <RNText
      accessibilityRole="header"
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[{ fontFamily: font.heading, fontSize, lineHeight, color: color ?? c.ink, textAlign: center ? "center" : undefined }, style]}
    />
  );
}

const SIZE = { xs: [12, 17], sm: [14, 20], md: [16, 23], lg: [18, 25], xl: [22, 28] } as const;

/** Body text in Space Grotesk. num lines digits up; muted is for secondary text. */
export function Text({
  size = "md",
  weight = "regular",
  muted,
  num,
  color,
  center,
  style,
  ...rest
}: Props & { size?: keyof typeof SIZE; weight?: "regular" | "medium" | "semibold" | "bold"; muted?: boolean; num?: boolean }) {
  const c = useColors();
  const [fontSize, lineHeight] = SIZE[size];
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[
        {
          fontFamily: font[weight],
          fontSize,
          lineHeight,
          color: color ?? (muted ? c.muted : c.ink),
          textAlign: center ? "center" : undefined,
          fontVariant: num ? ["tabular-nums"] : undefined,
        },
        style,
      ]}
    />
  );
}

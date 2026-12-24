import { useEffect, type ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import type { Mode } from "@/lib/games";
import { useSettings } from "~/lib/store";
import { font, radius, useColors, type Tone } from "~/theme";

import { Text } from "./text";

/** A white card. With onPress it becomes a button. */
export function Card({ children, onPress, label, tint, style }: { children: ReactNode; onPress?: () => void; label?: string; tint?: Tone; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const bg = tint ? { blue: c.tintBlue, yellow: c.tintYellow, coral: c.tintCoral }[tint] : c.surface;
  const base: ViewStyle = { backgroundColor: bg, borderRadius: radius.sm, padding: 18, gap: 10, boxShadow: c.lift };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [base, style, pressed && { transform: [{ translateY: 2 }] }]}>
      {children}
    </Pressable>
  );
}

/** The points unit: a small yellow stud. */
export function Stud({ size = 14 }: { size?: number }) {
  const c = useColors();
  return (
    <View style={{ width: size, height: size, borderRadius: size, backgroundColor: c.yellowDeep }}>
      <View style={{ width: size, height: size - Math.max(2, size * 0.14), borderRadius: size, backgroundColor: c.yellow }} />
    </View>
  );
}

/** A stud balance pill. */
export function Studs({ n, plus, large, label }: { n: number; plus?: boolean; large?: boolean; label?: string }) {
  const c = useColors();
  return (
    <View
      accessible
      accessibilityLabel={`${n} studs${label ? ` ${label}` : ""}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        gap: large ? 8 : 5,
        paddingVertical: large ? 8 : 4,
        paddingLeft: large ? 12 : 6,
        paddingRight: large ? 16 : 12,
        borderRadius: 999,
        backgroundColor: c.tintYellow,
      }}
    >
      <Stud size={large ? 20 : 14} />
      <Text size={large ? "lg" : "sm"} weight="semibold" num>
        {plus ? "+" : ""}
        {formatNumber(n)}
      </Text>
    </View>
  );
}

/** Small uppercase label with an optional colour square. */
export function Chip({ children, tone }: { children: string; tone?: Tone }) {
  const c = useColors();
  const bg = tone ? { blue: c.tintBlue, yellow: c.tintYellow, coral: c.tintCoral }[tone] : c.sunken;
  const dot = tone ? { blue: c.blue, yellow: c.yellowDeep, coral: c.coral }[tone] : null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.xs, backgroundColor: bg }}>
      {dot && <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: dot }} />}
      <Text size="xs" weight="semibold" muted={!tone} style={{ letterSpacing: 0.7, textTransform: "uppercase" }}>
        {children}
      </Text>
    </View>
  );
}

/** Mode colours are fixed: solo blue, duo coral, group yellow. */
export const ModeChip = ({ mode }: { mode: Mode }) => <Chip tone={mode === "solo" ? "blue" : mode === "duo" ? "coral" : "yellow"}>{mode}</Chip>;

/** Ten brick cells toward a goal. */
export function Progress({ value, max, label }: { value: number; max: number; label?: string }) {
  const c = useColors();
  const on = Math.max(0, Math.min(10, Math.floor((value / Math.max(1, max)) * 10)));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: Math.min(value, max) }}
      style={{ flexDirection: "row", gap: 4 }}
    >
      {Array.from({ length: 10 }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 10, borderRadius: 2, overflow: "hidden", backgroundColor: i < on ? c.yellow : c.sunken }}>
          {i < on && <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 2, backgroundColor: c.yellowDeep }} />}
        </View>
      ))}
    </View>
  );
}

/** Four digits staff read off the screen. */
export function CodeCells({ code, label }: { code: string; label: string }) {
  const c = useColors();
  return (
    <View accessible accessibilityLabel={`${label} ${code.split("").join(" ")}`} style={{ flexDirection: "row", gap: 8 }}>
      {code.split("").map((d, i) => (
        <View key={i} style={{ width: 54, height: 62, borderRadius: radius.xs, backgroundColor: c.sunken, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
          <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 3, backgroundColor: c.line }} />
          <Text allowFontScaling={false} style={{ fontFamily: font.mono, fontSize: 30, lineHeight: 36 }}>
            {d}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** A tinted message box. coral is for problems. */
export function Note({ children, tone = "coral" }: { children: ReactNode; tone?: Tone | "plain" }) {
  const c = useColors();
  const bg = { blue: c.tintBlue, yellow: c.tintYellow, coral: c.tintCoral, plain: c.sunken }[tone];
  return (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: bg, borderRadius: radius.sm, padding: 12 }}>
      {typeof children === "string" ? <Text size="sm">{children}</Text> : children}
    </View>
  );
}

/** A pulsing placeholder while something loads. */
export function Skeleton({ height, width = "100%" }: { height: number; width?: ViewStyle["width"] }) {
  const c = useColors();
  const { reducedMotion } = useSettings();
  const o = useSharedValue(1);
  useEffect(() => {
    if (!reducedMotion) o.set(withRepeat(withTiming(0.5, { duration: 800 }), -1, true));
    return () => cancelAnimation(o);
  }, [o, reducedMotion]);
  const pulse = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View accessibilityLabel="Loading" style={[{ height, width, borderRadius: radius.sm, backgroundColor: c.sunken }, pulse]} />;
}

/* Hermes groups digits the Indian way by hand, so this doesn't depend on the phone's Intl data. */
export function formatNumber(n: number): string {
  const s = String(Math.abs(Math.round(n)));
  const head = s.slice(0, -3);
  const out = head ? `${head.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${s.slice(-3)}` : s;
  return n < 0 ? `-${out}` : out;
}

export const rupees = (n: number) => `₹${formatNumber(n)}`;

/** "2h 14m" */
export function formatLeft(ms: number) {
  if (ms <= 0) return "0m";
  const m = Math.ceil(ms / 60000);
  const h = Math.floor(m / 60);
  return h ? `${h}h ${m % 60}m` : `${m}m`;
}

/** "9:41" */
export function formatClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;

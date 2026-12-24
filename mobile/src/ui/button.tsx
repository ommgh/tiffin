import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from "react-native";

import { tap } from "~/lib/haptics";
import { radius, useColors } from "~/theme";

import { Text } from "./text";

type Variant = "action" | "yellow" | "coral" | "ghost";

type Props = {
  children: ReactNode;
  onPress?: () => void;
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
  disabled?: boolean;
  /** shows a spinner and blocks presses */
  busy?: boolean;
  /** needed when children isn't readable text */
  label?: string;
  style?: StyleProp<ViewStyle>;
};

const PAD = { sm: [7, 14, 44], md: [11, 22, 52], lg: [15, 28, 62] } as const;

/** The brick button: a toy brick with a 4px lip that shrinks when pressed. White text only on action. */
export function Button({ children, onPress, variant = "action", size = "md", icon, disabled, busy, label, style }: Props) {
  const c = useColors();
  const look = {
    action: { bg: c.action, lip: c.blueShadow, ink: c.onAction },
    yellow: { bg: c.yellow, lip: c.yellowDeep, ink: c.onBrick },
    coral: { bg: c.coral, lip: c.coralDeep, ink: c.onBrick },
    ghost: { bg: c.surface, lip: c.line, ink: c.ink },
  }[variant];
  const [pv, ph, minHeight] = PAD[size];
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPressIn={tap}
      onPress={onPress}
      style={[{ opacity: disabled ? 0.55 : 1 }, style]}
    >
      {({ pressed }) => (
        <View
          style={{
            minHeight,
            transform: [{ translateY: pressed ? 2 : 0 }],
            borderRadius: radius.xs,
            backgroundColor: look.bg,
            borderWidth: variant === "ghost" ? 1 : 0,
            borderColor: c.line,
            overflow: "hidden",
            justifyContent: "center",
          }}
        >
          <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: pressed ? 2 : variant === "ghost" ? 3 : 4, backgroundColor: look.lip }} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingTop: pv, paddingBottom: pv + 4, paddingHorizontal: ph }}>
            {busy ? <ActivityIndicator size="small" color={look.ink} /> : icon}
            {typeof children === "string" || typeof children === "number" ? (
              <Text size={size === "lg" ? "lg" : size === "sm" ? "sm" : "md"} weight="semibold" num color={look.ink} center numberOfLines={2} style={{ flexShrink: 1 }}>
                {children}
              </Text>
            ) : (
              children
            )}
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** A quiet text-only action, with a full-size touch target. */
export function TextButton({ children, onPress, color }: { children: string; onPress?: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, justifyContent: "center", alignItems: "center", paddingHorizontal: 12 }}>
      <Text size="sm" weight="semibold" muted={!color} color={color}>
        {children}
      </Text>
    </Pressable>
  );
}

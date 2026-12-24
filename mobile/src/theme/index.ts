import { useColorScheme } from "react-native";

import { useSettings } from "~/lib/store";

/*
  Tiffin design tokens for React Native. The source of truth is src/app/globals.css in the web app;
  keep the two in step.
*/

const brick = {
  blue: "#5b97ff",
  blueDeep: "#2a62e0",
  blueShadow: "#1c4cbc",
  yellow: "#ffd16b",
  yellowDeep: "#e9a93a",
  coral: "#ff6b77",
  coralDeep: "#e04a5a",
  /** the only colour white text may sit on */
  action: "#2a62e0",
  onAction: "#ffffff",
  /** text on yellow and coral, in both themes */
  onBrick: "#141519",
};

const light = {
  ...brick,
  ground: "#f5f4f1",
  surface: "#ffffff",
  sunken: "#ecebe7",
  line: "#e2e0db",
  ink: "#141519",
  muted: "#66686c",
  tintBlue: "#e7efff",
  tintYellow: "#fff3d6",
  tintCoral: "#ffe3e6",
  positive: "#17703f",
  critical: "#b42335",
  focus: "#2a62e0",
  lift: "2.4px 6.9px 4.8px 0px rgba(46, 49, 66, 0.15)",
};

export type Colors = typeof light;

const dark: Colors = {
  ...brick,
  ground: "#121316",
  surface: "#1b1c20",
  sunken: "#25262b",
  line: "#34353a",
  ink: "#f3f2ee",
  muted: "#a4a6ab",
  tintBlue: "#1c2a47",
  tintYellow: "#3a3120",
  tintCoral: "#3a1f23",
  positive: "#5fd08f",
  critical: "#ff8a95",
  focus: "#8bb6ff",
  lift: "0px 6px 12px 0px rgba(0, 0, 0, 0.45)",
};

export const radius = { xs: 4, sm: 6, md: 12, lg: 28 } as const;
export const space = { page: 16, gap: 12, section: 24 } as const;

/** Loaded in src/app/_layout.tsx. Bungee has one weight and is caps by design. */
export const font = {
  heading: "Bungee_400Regular",
  regular: "SpaceGrotesk_400Regular",
  medium: "SpaceGrotesk_500Medium",
  semibold: "SpaceGrotesk_600SemiBold",
  bold: "SpaceGrotesk_700Bold",
  /** room, bill and redemption codes */
  mono: "GeistMono_600SemiBold",
} as const;

export type Tone = "blue" | "yellow" | "coral";
export const modeTone = { solo: "blue", duo: "coral", group: "yellow" } as const;

export function useIsDark(): boolean {
  const { theme } = useSettings();
  const system = useColorScheme();
  return theme === "system" ? system === "dark" : theme === "dark";
}

export const useColors = (): Colors => (useIsDark() ? dark : light);

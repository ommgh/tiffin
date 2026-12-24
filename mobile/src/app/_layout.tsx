import { Bungee_400Regular } from "@expo-google-fonts/bungee/400Regular";
import { GeistMono_600SemiBold } from "@expo-google-fonts/geist-mono/600SemiBold";
import { SpaceGrotesk_400Regular } from "@expo-google-fonts/space-grotesk/400Regular";
import { SpaceGrotesk_500Medium } from "@expo-google-fonts/space-grotesk/500Medium";
import { SpaceGrotesk_600SemiBold } from "@expo-google-fonts/space-grotesk/600SemiBold";
import { SpaceGrotesk_700Bold } from "@expo-google-fonts/space-grotesk/700Bold";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { ReminderTaps } from "~/features/me/reminder-taps";
import { startAccount } from "~/lib/account";
import { startReminders } from "~/lib/reminders";
import { boot, useReady } from "~/lib/store";
import { useColors, useIsDark } from "~/theme";

void SplashScreen.preventAutoHideAsync();
void boot();

// a deep link (tiffin://t/CK07) still has the tabs underneath to go back to
export const unstable_settings = { anchor: "(tabs)" };

export default function RootLayout() {
  const [fonts, fontError] = useFonts({
    Bungee_400Regular,
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    GeistMono_600SemiBold,
  });
  const loaded = useReady();
  const ready = loaded && (fonts || !!fontError);
  const c = useColors();
  const dark = useIsDark();

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  useEffect(() => {
    if (!loaded) return;
    startAccount();
    startReminders();
  }, [loaded]);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(c.ground);
  }, [c.ground]);

  if (!ready) return null;
  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: c.action, background: c.ground, card: c.surface, text: c.ink, border: c.line } }}>
        <StatusBar style={dark ? "light" : "dark"} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.ground } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="welcome" options={{ animation: "fade", gestureEnabled: false }} />
          <Stack.Screen name="scan" options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }} />
          <Stack.Screen name="t/[code]" options={{ animation: "fade" }} />
          <Stack.Screen name="play/[game]" options={{ animation: "slide_from_bottom", gestureEnabled: false }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="claim" options={{ animation: "fade" }} />
        </Stack>
        {Platform.OS !== "web" && <ReminderTaps />}
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { BackHandler } from "react-native";

import { setSetting } from "~/lib/store";

type Root = { index: number; routes: { name: string }[] } | undefined;

/** Leave a screen a link opened, for the tabs. Whoever gets here knows Tiffin, so the first-run screens are done. */
export function useGoHome() {
  const router = useRouter();
  const navigation = useNavigation();
  return () => {
    setSetting("welcomed", true);
    const root = navigation.getState() as Root;
    // back to the tabs when they are underneath; opened over the welcome screen, clear that away too
    if (root?.routes[0]?.name !== "(tabs)" && router.canDismiss()) router.dismissAll();
    router.dismissTo("/");
  };
}

/**
  Back always means the tabs, even when a link opened this screen on top of a game or another table.
  Returns whether the iOS swipe back may stay on, which is only when the tabs are what's underneath.
*/
export function useBackHome(goHome: () => void): boolean {
  const navigation = useNavigation();
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        goHome();
        return true;
      });
      return () => sub.remove();
    }, [goHome]),
  );
  const [swipe] = useState(() => {
    const root = navigation.getState() as Root;
    return !!root && root.routes[root.index - 1]?.name === "(tabs)";
  });
  return swipe;
}

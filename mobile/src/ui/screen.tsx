import type { ReactNode } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { space, useColors } from "~/theme";

/** A page: safe areas, side gutters, and a scroll view unless fixed. onRefresh adds pull to refresh. */
export function Screen({
  children,
  fixed,
  gap = 20,
  refreshing = false,
  onRefresh,
  tabs,
}: {
  children: ReactNode;
  fixed?: boolean;
  gap?: number;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** inside the tab bar, which handles the bottom inset itself */
  tabs?: boolean;
}) {
  const c = useColors();
  const i = useSafeAreaInsets();
  const pad = { paddingTop: i.top + 12, paddingBottom: (tabs ? 0 : i.bottom) + 24, paddingHorizontal: space.page, gap };
  if (fixed) return <View style={[{ flex: 1, backgroundColor: c.ground }, pad]}>{children}</View>;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.ground }}
      contentContainerStyle={[pad, { flexGrow: 1 }]}
      contentInsetAdjustmentBehavior="never"
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.muted} colors={[c.action]} progressViewOffset={i.top} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

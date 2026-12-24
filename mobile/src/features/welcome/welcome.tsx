import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { setSetting, useSettings } from "~/lib/store";
import { space, useColors } from "~/theme";
import { BrickScene, Button, Heading, Logo, Text, TextButton, type SceneBrick } from "~/ui";

const PANELS: { title: string; body: string; bricks: SceneBrick[] }[] = [
  {
    title: "Small games between bites.",
    body: "Quick games for the wait at your cafe table. Play solo, two thumbs on one phone, or pass it round the table. Always free.",
    bricks: [
      { w: 4, d: 2, tone: "coral" },
      { w: 4, d: 2, tone: "yellow", y: 1.2 },
      { w: 4, d: 2, tone: "blue", y: 2.4, imprint: "PLAY" },
    ],
  },
  {
    title: "Earn studs.\nEat treats.",
    body: "Scan the QR on your table and your games there earn studs. Swap them at the counter for the cafe's treats, like a cookie or a coffee. Studs can't be bought or cashed out, only played for.",
    bricks: [
      { w: 2, d: 2, tone: "yellow", x: -3 },
      { w: 2, d: 2, tone: "yellow", x: -1 },
      { w: 2, d: 2, tone: "yellow", x: -1, y: 1.2 },
      { w: 2, d: 2, tone: "yellow", x: 1 },
      { w: 2, d: 2, tone: "yellow", x: 1, y: 1.2 },
      { w: 2, d: 2, tone: "yellow", x: 1, y: 2.4 },
      { w: 2, d: 2, tone: "coral", x: 3 },
      { w: 2, d: 2, tone: "coral", x: 3, y: 1.2 },
      { w: 2, d: 2, tone: "coral", x: 3, y: 2.4 },
      { w: 2, d: 2, tone: "blue", x: 3, y: 3.6 },
    ],
  },
  {
    title: "Every cafe,\none place.",
    body: "This app keeps your studs, streaks and bests from every Tiffin cafe you play at. Checking in is one scan, and it can nudge you before a streak runs out.",
    bricks: [
      { w: 6, d: 2, tone: "ice" },
      { w: 2, d: 2, tone: "blue", x: -2, y: 1.2 },
      { w: 2, d: 2, tone: "yellow", y: 1.2 },
      { w: 2, d: 2, tone: "coral", x: 2, y: 1.2 },
      { w: 2, d: 2, tone: "coral", x: -2, y: 2.4 },
      { w: 2, d: 2, tone: "blue", x: 2, y: 2.4 },
      { w: 2, d: 2, tone: "yellow", x: -2, y: 3.6 },
    ],
  },
];

/** First run: three short panels to swipe, with both ways on always in reach. */
export function Welcome() {
  const c = useColors();
  const i = useSafeAreaInsets();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { reducedMotion } = useSettings();
  const [page, setPage] = useState(0);
  const pager = useRef<ScrollViewInstance>(null);
  const art = Math.min(width - 96, height * 0.3, 300);

  const done = () => {
    setSetting("welcomed", true);
    router.replace("/");
  };
  const scan = () => {
    done();
    // over the tabs, so closing the camera lands there
    router.push("/scan");
  };
  const show = (n: number) => {
    pager.current?.scrollTo({ x: n * width, animated: !reducedMotion });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.ground, paddingTop: i.top + 12, paddingBottom: i.bottom + 16 }}>
      <View style={{ paddingHorizontal: space.page }}>
        <Logo />
      </View>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={{ flex: 1 }}
      >
        {PANELS.map((p, n) => (
          <ScrollView
            key={p.title}
            style={{ width }}
            contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", gap: 14, paddingHorizontal: space.page + 8, paddingVertical: 16 }}
            showsVerticalScrollIndicator={false}
            // the panels off to the side stay out of the screen reader's way
            accessibilityElementsHidden={n !== page}
            importantForAccessibility={n === page ? "auto" : "no-hide-descendants"}
          >
            <BrickScene width={art} height={art * 0.8} bricks={p.bricks} imprintSize={80} />
            <Heading center>{p.title}</Heading>
            <Text muted center>
              {p.body}
            </Text>
          </ScrollView>
        ))}
      </ScrollView>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`Page ${page + 1} of ${PANELS.length}`}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => show(Math.max(0, Math.min(PANELS.length - 1, page + (e.nativeEvent.actionName === "increment" ? 1 : -1))))}
        style={{ flexDirection: "row", justifyContent: "center", gap: 6, paddingVertical: 14 }}
      >
        {PANELS.map((p, n) => (
          <View key={p.title} style={{ width: n === page ? 26 : 12, height: 8, borderRadius: 2, backgroundColor: n === page ? c.action : c.line }} />
        ))}
      </View>
      <View style={{ paddingHorizontal: space.page, gap: 8 }}>
        <Button size="lg" onPress={scan}>
          Scan my table
        </Button>
        <TextButton onPress={done}>Look around first</TextButton>
      </View>
    </View>
  );
}

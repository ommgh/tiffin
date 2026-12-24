import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { useIsFocused, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { AppState, BackHandler, Linking, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { nope, thud } from "~/lib/haptics";
import { parseTableLink, tableParams, type TableLink } from "~/lib/table-link";
import { radius, space, useColors, useIsDark } from "~/theme";
import { BrickScene, Button, Heading, Screen, Skeleton, Text } from "~/ui";

import { IconButton } from "./icon-button";
import { TypeCode } from "./type-code";

/** How long a "that's not a table" nudge stays, and the least time between two of them. */
const NUDGE_MS = 3500;

/** The full-screen table scanner, with typing the code as the way round the camera. */
export function Scanner() {
  const router = useRouter();
  const focused = useIsFocused();
  const [permission, ask, recheck] = useCameraPermissions();
  const [typing, setTyping] = useState(false);
  // opening the table takes a moment, and the camera sees the same card many times a second
  const handled = useRef(false);

  // back from the phone's settings
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void recheck();
    });
    return () => sub.remove();
  }, [recheck]);

  useEffect(() => {
    if (!typing) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setTyping(false);
      return true;
    });
    return () => sub.remove();
  }, [typing]);

  useEffect(() => {
    if (focused) handled.current = false;
  }, [focused]);

  const open = (link: TableLink) => {
    if (handled.current) return;
    handled.current = true;
    thud();
    router.replace({ pathname: "/t/[code]", params: tableParams(link) });
  };
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const type = () => setTyping(true);

  if (typing) return <TypeCode onOpen={open} onBack={() => setTyping(false)} />;
  if (permission?.granted) return <Camera live={focused} onOpen={open} onClose={close} onType={type} />;

  return (
    <Screen>
      <View style={{ alignItems: "flex-end" }}>
        <IconButton icon="close" label="Close" onPress={close} />
      </View>
      {!permission ? (
        <View style={{ flex: 1, justifyContent: "center", gap: 16 }}>
          <Skeleton height={180} />
          <Skeleton height={34} />
        </View>
      ) : (
        <>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }}>
            <BrickScene
              width={190}
              height={140}
              bricks={[
                { w: 4, d: 2, tone: "blue" },
                { w: 2, d: 2, tone: "yellow", x: -1, y: 1.2 },
                { w: 2, d: 2, tone: "coral", x: 1, y: 1.2 },
              ]}
            />
            <Heading center>{permission.canAskAgain ? "Your table has a QR code." : "The camera is off for Tiffin."}</Heading>
            <Text muted center>
              {permission.canAskAgain
                ? "Tiffin needs the camera to read it, so we know which table you're at. That's all it's used for: no photos, no video."
                : "Allow the camera for Tiffin in your phone's settings, then come back here. Your phone's own camera app can scan the card too."}
            </Text>
          </View>
          <View style={{ gap: 10 }}>
            <Button size="lg" onPress={() => void (permission.canAskAgain ? ask() : Linking.openSettings())}>
              {permission.canAskAgain ? "Continue" : "Open settings"}
            </Button>
            <Button variant="ghost" onPress={type}>
              Type the code instead
            </Button>
          </View>
        </>
      )}
    </Screen>
  );
}

function Camera({ live, onOpen, onClose, onType }: { live: boolean; onOpen: (l: TableLink) => void; onClose: () => void; onType: () => void }) {
  const c = useColors();
  const dark = useIsDark();
  const i = useSafeAreaInsets();
  const [torch, setTorch] = useState(false);
  const [broken, setBroken] = useState(false);
  const [nudge, setNudge] = useState(0);
  const nudgedAt = useRef(0);

  useEffect(() => {
    if (!nudge) return;
    const id = setTimeout(() => setNudge(0), NUDGE_MS);
    return () => clearTimeout(id);
  }, [nudge]);

  const scanned = ({ data }: BarcodeScanningResult) => {
    const link = parseTableLink(data);
    if (link) return onOpen(link);
    const now = Date.now();
    if (now - nudgedAt.current < NUDGE_MS) return;
    nudgedAt.current = now;
    nope();
    setNudge(now);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.onBrick }}>
      <StatusBar style="light" />
      {/* unmounted when another screen is on top: only iOS can pause a mounted camera */}
      {live && !broken && (
        <CameraView
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={scanned}
          onMountError={() => setBroken(true)}
          accessibilityLabel="Camera, looking for a table QR code"
        />
      )}
      <View style={{ paddingTop: i.top + 12, paddingHorizontal: space.page, flexDirection: "row", justifyContent: "space-between" }}>
        <IconButton icon="close" label="Close" onPress={onClose} />
        {!broken && <IconButton icon="torch" label="Torch" on={torch} onPress={() => setTorch((t) => !t)} />}
      </View>
      <Frame bad={!!nudge} />
      <View
        style={{
          margin: 12,
          marginBottom: i.bottom + 12,
          padding: 18,
          gap: 14,
          borderRadius: radius.md,
          backgroundColor: c.surface,
          borderWidth: dark ? 1 : 0,
          borderColor: c.line,
        }}
      >
        <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
          <Heading level={2}>{broken ? "The camera won't start." : nudge ? "Not a Tiffin table." : "Scan your table"}</Heading>
          <Text size="sm" muted>
            {broken
              ? "Another app may be using it. Close this and try again, or type the code."
              : nudge
                ? "That QR belongs to something else. Look for the Tiffin card on your table."
                : "Point your phone at the QR on the Tiffin card. It opens by itself."}
          </Text>
        </View>
        <Button variant="ghost" size="sm" onPress={onType}>
          Type the code instead
        </Button>
      </View>
    </View>
  );
}

/** Four brick corners around the middle of the view, as big as the space allows. Coral after a wrong code. */
function Frame({ bad }: { bad: boolean }) {
  const c = useColors();
  const [size, setSize] = useState(0);
  const fit = ({ nativeEvent: { layout } }: LayoutChangeEvent) => setSize(Math.round(Math.max(120, Math.min(layout.width - 96, layout.height - 40, 290))));
  const corner = { position: "absolute", width: 46, height: 46, borderColor: bad ? c.coral : c.yellow } as const;
  const w = 7;
  return (
    <View pointerEvents="none" onLayout={fit} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      {size > 0 && (
        <View style={{ width: size, height: size }}>
          <View style={[corner, { left: 0, top: 0, borderLeftWidth: w, borderTopWidth: w, borderTopLeftRadius: radius.md }]} />
          <View style={[corner, { right: 0, top: 0, borderRightWidth: w, borderTopWidth: w, borderTopRightRadius: radius.md }]} />
          <View style={[corner, { left: 0, bottom: 0, borderLeftWidth: w, borderBottomWidth: w, borderBottomLeftRadius: radius.md }]} />
          <View style={[corner, { right: 0, bottom: 0, borderRightWidth: w, borderBottomWidth: w, borderBottomRightRadius: radius.md }]} />
        </View>
      )}
    </View>
  );
}

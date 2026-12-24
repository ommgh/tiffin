import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Alert, AppState, Linking, Pressable, Switch, View } from "react-native";

import { site } from "@/lib/site";
import { IconButton } from "~/features/checkin/icon-button";
import { deleteAccount, startOver } from "~/lib/account";
import { tap } from "~/lib/haptics";
import { remindersAllowed, setRemindersOn } from "~/lib/reminders";
import { setSetting, usePlayer, useSettings, type Player, type ThemeChoice } from "~/lib/store";
import { radius, useColors } from "~/theme";
import { Button, Card, Heading, Note, plural, Screen, Text, TextButton } from "~/ui";

export function Settings() {
  const router = useRouter();
  const player = usePlayer();
  const s = useSettings();
  return (
    <Screen>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/me"))} />
        <Heading style={{ flex: 1 }}>Settings</Heading>
      </View>

      <Section title="Playing">
        <Toggle label="Sound" on={s.sound} set={(v) => setSetting("sound", v)} />
        <Toggle
          label="Vibration"
          on={s.haptics}
          set={(v) => {
            setSetting("haptics", v);
            // a sample of what they switched on
            tap();
          }}
        />
        <Toggle label="Less motion" note="Fewer slides and bounces" on={s.reducedMotion} set={(v) => setSetting("reducedMotion", v)} />
      </Section>

      <Section title="Look">
        <ThemePicker value={s.theme} />
      </Section>

      <Section title="Reminders">
        <Reminders on={s.reminders} />
      </Section>

      <AccountActions player={player} />

      <View style={{ alignItems: "center", gap: 2 }}>
        <TextButton onPress={() => void writeToUs()}>{`Write to us: ${site.contactEmail}`}</TextButton>
        <Text size="xs" muted num>
          {site.name} {Constants.expoConfig?.version ?? ""}
        </Text>
      </View>
    </Screen>
  );
}

async function writeToUs() {
  try {
    await Linking.openURL(`mailto:${site.contactEmail}?subject=${encodeURIComponent("Tiffin app")}`);
  } catch {
    Alert.alert("No mail app found", `Write to ${site.contactEmail} from any email.`);
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Heading level={3}>{title}</Heading>
      <Card style={{ paddingVertical: 6, gap: 0 }}>{children}</Card>
    </View>
  );
}

function Toggle({ label, note, on, set, disabled }: { label: string; note?: string; on: boolean; set: (v: boolean) => void; disabled?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={note}
      accessibilityState={{ checked: on, disabled }}
      disabled={disabled}
      onPress={() => set(!on)}
      style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 }}
    >
      <View style={{ flex: 1 }}>
        <Text weight="semibold">{label}</Text>
        {note && (
          <Text size="sm" muted>
            {note}
          </Text>
        )}
      </View>
      {/* the whole row is the switch; this one only shows its state */}
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Switch value={on} disabled={disabled} trackColor={{ true: c.action, false: c.line }} thumbColor="#ffffff" ios_backgroundColor={c.line} />
      </View>
    </Pressable>
  );
}

const THEMES: { id: ThemeChoice; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "Match phone" },
];

function ThemePicker({ value }: { value: ThemeChoice }) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={{ flexDirection: "row", gap: 8, paddingVertical: 8 }}>
      {THEMES.map((t) => {
        const on = t.id === value;
        return (
          <Pressable
            key={t.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPressIn={tap}
            onPress={() => setSetting("theme", t.id)}
            style={{
              flex: 1,
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 6,
              paddingVertical: 6,
              borderRadius: radius.xs,
              borderWidth: 2,
              borderColor: on ? c.action : c.line,
              backgroundColor: on ? c.tintBlue : c.surface,
            }}
          >
            <Text size="sm" weight="semibold" center>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Reminders({ on }: { on: boolean }) {
  const [busy, setBusy] = useState(false);
  // null until checked; the phone's own settings can change while the app is in the background
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [refused, setRefused] = useState(false);
  useEffect(() => {
    const check = () => void remindersAllowed().then(setAllowed);
    check();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") check();
    });
    return () => sub.remove();
  }, []);

  const set = async (v: boolean) => {
    setBusy(true);
    const now = await setRemindersOn(v);
    setRefused(v && !now);
    setAllowed(await remindersAllowed());
    setBusy(false);
  };
  const blocked = allowed === false && (on || refused);

  return (
    <>
      <Toggle label="Streaks and treats" note="Before a streak ends, when a treat is waiting, or when a code is about to run out. Twice a week at most, between 10 am and 8 pm." on={on} set={(v) => void set(v)} disabled={busy} />
      {blocked && (
        <View style={{ paddingBottom: 10, gap: 10 }}>
          <Note>{on ? "Your phone is blocking Tiffin's notifications, so reminders can't show." : "Your phone is blocking Tiffin's notifications. Allow them there, then switch this on."}</Note>
          <Button variant="ghost" size="sm" onPress={() => void Linking.openSettings()}>
            Open phone settings
          </Button>
        </View>
      )}
    </>
  );
}

function AccountActions({ player }: { player: Player | null }) {
  const router = useRouter();
  const c = useColors();
  const [busy, setBusy] = useState<"out" | "delete" | null>(null);
  if (!player) return null;
  const { isGuest, google, email } = player.account;
  const withStuds = Object.values(player.venues).filter((v) => v.studs > 0);
  const studs = withStuds.reduce((a, v) => a + v.studs, 0);
  const what = studs > 0 ? `your ${plural(studs, "stud")} at ${plural(withStuds.length, "cafe")}, your streaks and your scores` : "your streaks and your scores";

  const out = async () => {
    setBusy("out");
    await startOver();
    setBusy(null);
    router.dismissTo("/me");
  };
  const remove = async () => {
    setBusy("delete");
    const error = await deleteAccount();
    setBusy(null);
    if (error) return Alert.alert("That didn't work", error);
    router.dismissTo("/");
    Alert.alert("All deleted", "You're a new guest now. Come say hi again any time.");
  };

  const askOut = () =>
    isGuest
      ? Alert.alert("Start over as a new guest?", `This phone forgets ${what}. Nobody can bring them back, not even us.${google ? " To keep them, sign in with Google first." : ""}`, [
          { text: "Not now", style: "cancel" },
          { text: "Start over", style: "destructive", onPress: () => void out() },
        ])
      : Alert.alert("Sign out on this phone?", "Your studs stay safe in your account. Sign in with Google again to see them. Until then you play here as a new guest.", [
          { text: "Stay signed in", style: "cancel" },
          { text: "Sign out", onPress: () => void out() },
        ]);
  const askDelete = () =>
    Alert.alert(
      isGuest ? "Delete your data?" : "Delete your account?",
      `This deletes ${what} for good, at every cafe${isGuest ? "" : " and on every phone"}. Cafes keep a record of treats and bills without your name. It can't be undone.`,
      [
        { text: "Keep it", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => void remove() },
      ],
    );

  return (
    <View style={{ gap: 10 }}>
      <Heading level={3}>Account</Heading>
      <Text size="sm" muted>
        {isGuest ? "You're playing as a guest on this phone." : `Signed in${email ? ` as ${email}` : ""}.`}
      </Text>
      <Button variant="ghost" onPress={askOut} busy={busy === "out"} disabled={busy === "delete"}>
        {isGuest ? "Start over as a new guest" : "Sign out"}
      </Button>
      {busy === "delete" ? (
        <Text size="sm" muted center>
          Deleting…
        </Text>
      ) : (
        <TextButton color={c.critical} onPress={busy ? undefined : askDelete}>
          {isGuest ? "Delete my data" : "Delete my account"}
        </TextButton>
      )}
    </View>
  );
}

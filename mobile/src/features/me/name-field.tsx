import { useRef, useState } from "react";
import { TextInput, View } from "react-native";

import { setName } from "~/lib/store";
import { font, radius, useColors } from "~/theme";
import { Text } from "~/ui";

/** Display name. Saves when they press done or tap away, and says so. */
export function NameField({ saved }: { saved: string }) {
  const c = useColors();
  // null: not being edited, so show what the server has
  const [draft, setDraft] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [status, setStatus] = useState<{ text: string; bad?: boolean } | null>(null);
  // pressing done also blurs the field, so the same name could go out twice
  const sending = useRef<string | null>(null);

  const save = async () => {
    if (draft === null) return;
    const name = draft.trim();
    if (name === sending.current) return;
    if (name === saved) {
      setDraft(null);
      setStatus(null);
      return;
    }
    sending.current = name;
    setStatus({ text: "Saving…" });
    const error = await setName(name);
    sending.current = null;
    // keep what they typed when it didn't save, or when they are already typing something else
    if (!error) setDraft((d) => (d?.trim() === name ? null : d));
    setStatus(error ? { text: `Not saved. ${error}`, bad: true } : { text: name ? "Saved" : "Name removed" });
  };

  return (
    <View style={{ gap: 6 }}>
      <Text size="sm" weight="semibold">
        Your name at the table
      </Text>
      <TextInput
        value={draft ?? saved}
        onChangeText={(t) => {
          setDraft(t);
          setStatus(null);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          void save();
        }}
        onSubmitEditing={() => void save()}
        placeholder="Pick a display name"
        placeholderTextColor={c.muted}
        maxLength={24}
        autoCorrect={false}
        autoCapitalize="words"
        autoComplete="off"
        returnKeyType="done"
        maxFontSizeMultiplier={1.4}
        accessibilityLabel="Display name"
        style={{
          minHeight: 52,
          borderRadius: radius.xs,
          borderWidth: 2,
          borderColor: focused ? c.focus : c.sunken,
          backgroundColor: c.sunken,
          paddingHorizontal: 12,
          paddingVertical: 8,
          fontFamily: font.semibold,
          fontSize: 18,
          color: c.ink,
        }}
      />
      <Text size="xs" muted={!status?.bad} color={status?.bad ? c.critical : undefined} accessibilityLiveRegion="polite">
        {status?.text ?? "Shown on the cafe's leaderboards."}
      </Text>
    </View>
  );
}

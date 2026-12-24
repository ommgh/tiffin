import { useState } from "react";
import { KeyboardAvoidingView, Platform, TextInput, View } from "react-native";

import { DEMO_TABLE } from "~/lib/config";
import { nope } from "~/lib/haptics";
import { parseTableLink, type TableLink } from "~/lib/table-link";
import { font, radius, useColors } from "~/theme";
import { Button, Heading, Note, Screen, Text } from "~/ui";

import { IconButton } from "./icon-button";

/** For people without a camera to hand. A typed code has no key, so what it earns is up to the server. */
export function TypeCode({ onOpen, onBack }: { onOpen: (l: TableLink) => void; onBack: () => void }) {
  const c = useColors();
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(false);

  const go = () => {
    // people write CK 07 and CK-07 too
    const link = parseTableLink(text.replace(/[\s-]+/g, ""));
    if (link) return onOpen(link);
    nope();
    setWrong(true);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.ground }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Screen>
        <View style={{ alignItems: "flex-start" }}>
          <IconButton icon="back" label="Back" onPress={onBack} />
        </View>
        <View style={{ gap: 8 }}>
          <Heading>Type your table code</Heading>
          <Text muted>It&apos;s a few letters and a number, like {DEMO_TABLE}. The staff can tell you yours.</Text>
        </View>
        <TextInput
          value={text}
          onChangeText={(t) => {
            setText(t);
            setWrong(false);
          }}
          onSubmitEditing={go}
          autoFocus
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="go"
          maxLength={12}
          maxFontSizeMultiplier={1.3}
          placeholder={DEMO_TABLE}
          placeholderTextColor={c.muted}
          selectionColor={c.action}
          accessibilityLabel="Table code"
          style={{
            minHeight: 72,
            paddingHorizontal: 18,
            borderRadius: radius.sm,
            borderWidth: 2,
            borderColor: wrong ? c.critical : c.line,
            backgroundColor: c.surface,
            color: c.ink,
            fontFamily: font.mono,
            fontSize: 30,
            letterSpacing: 4,
            textAlign: "center",
          }}
        />
        {wrong && <Note>That doesn&apos;t look like a table code. It should be 2 to 4 letters, then the table number.</Note>}
        <Button size="lg" disabled={!text.trim()} onPress={go}>
          Go to my table
        </Button>
      </Screen>
    </KeyboardAvoidingView>
  );
}

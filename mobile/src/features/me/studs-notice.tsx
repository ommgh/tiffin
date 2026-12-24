import { View } from "react-native";

import { site } from "@/lib/site";
import { dismissStudsNotice, useStudsNotice } from "~/lib/account";
import { Note, Text, TextButton } from "~/ui";

/** Shown while a sign-in still owes the player their guest studs, so a zero never comes without a reason. */
export function StudsNotice() {
  const n = useStudsNotice();
  if (!n) return null;
  const [title, body] =
    n.kind === "moving"
      ? ["Your guest studs are on their way", "They're safe. We'll finish moving them as soon as we can reach Tiffin."]
      : n.kind === "signin"
        ? ["Your studs are in your Google account", "The sign-in got cut off at the last step. Sign in with Google again to see them."]
        : ["Check your studs", `Moving your guest studs took too long. If any are missing, write to ${site.contactEmail} with this code: ${n.guestId}`];
  return (
    <Note tone="blue">
      <View style={{ gap: 4 }}>
        <Text size="sm" weight="semibold">
          {title}
        </Text>
        <Text size="sm" selectable>
          {body}
        </Text>
        {n.kind === "check" && <TextButton onPress={dismissStudsNotice}>All good, hide this</TextButton>}
      </View>
    </Note>
  );
}

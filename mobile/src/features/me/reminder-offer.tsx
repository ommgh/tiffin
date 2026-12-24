import { useEffect, useState } from "react";

import { answerReminders, remindersAnswered, setRemindersOn } from "~/lib/reminders";
import { useSettings, type Player } from "~/lib/store";
import { Button, Card, Heading, Note, Text, TextButton } from "~/ui";

/** Offers reminders once, to someone who has been twice or has had a treat: they know what they'd be reminded of. */
export function ReminderOffer({ player }: { player: Player }) {
  const { reminders } = useSettings();
  const [state, setState] = useState<"hidden" | "asking" | "refused">("hidden");
  const [busy, setBusy] = useState(false);
  const visits = Object.values(player.venues).reduce((a, v) => a + v.visits, 0);
  const regular = visits >= 2 || player.redemptions.some((r) => r.status === "used");

  useEffect(() => {
    if (!regular || reminders) return;
    let live = true;
    void remindersAnswered().then((done) => {
      if (live && !done) setState((s) => (s === "hidden" ? "asking" : s));
    });
    return () => {
      live = false;
    };
  }, [regular, reminders]);

  if (state === "hidden" || reminders) return null;
  if (state === "refused") return <Note tone="plain">Your phone is blocking reminders. You can allow them any time from Settings, under You.</Note>;
  return (
    <Card tint="blue">
      <Heading level={3}>Want a nudge?</Heading>
      <Text size="sm">We can remind you before a streak ends or when a treat is waiting. Twice a week at most, never at night.</Text>
      <Button
        busy={busy}
        onPress={async () => {
          setBusy(true);
          const on = await setRemindersOn(true);
          setBusy(false);
          setState(on ? "hidden" : "refused");
        }}
      >
        Remind me
      </Button>
      <TextButton
        onPress={() => {
          void answerReminders();
          setState("hidden");
        }}
      >
        No thanks
      </TextButton>
    </Card>
  );
}

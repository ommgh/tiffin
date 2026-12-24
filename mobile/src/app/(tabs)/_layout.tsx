import { Redirect } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";

import { useSettings } from "~/lib/store";
import { font, useColors } from "~/theme";

export default function Tabs() {
  const c = useColors();
  const { welcomed } = useSettings();
  // only acts once the tabs are the screen in front, so a table link opened first is never held up
  if (!welcomed) return <Redirect href="/welcome" />;
  return (
    <NativeTabs
      labelVisibilityMode="labeled"
      backgroundColor={c.surface}
      indicatorColor={c.tintBlue}
      iconColor={{ default: c.muted, selected: c.action }}
      labelStyle={{ default: { color: c.muted, fontFamily: font.semibold }, selected: { color: c.ink, fontFamily: font.semibold } }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Play</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="gamecontroller.fill" md="stadia_controller" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="treats">
        <NativeTabs.Trigger.Label>Treats</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="cup.and.saucer.fill" md="local_cafe" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="leaders">
        <NativeTabs.Trigger.Label>Ranks</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="trophy.fill" md="trophy" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me">
        <NativeTabs.Trigger.Label>You</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.fill" md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

import * as Notifications from "expo-notifications";
import { useRouter, type Href } from "expo-router";
import { useEffect } from "react";

/** Opens the screen a tapped reminder points to, including the tap that started the app. Rendered after the navigator. */
export function ReminderTaps() {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url !== "string" || !url.startsWith("/")) return;
    // once only, or the next start would open it again
    Notifications.clearLastNotificationResponse();
    router.navigate(url as Href);
  }, [response, router]);
  return null;
}

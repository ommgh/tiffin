import { View } from "react-native";

import { useGoHome } from "~/features/checkin/go-home";
import { Button, Heading, Logo, Screen, Text } from "~/ui";

export default function NotFound() {
  const goHome = useGoHome();
  return (
    <Screen>
      <Logo />
      <View style={{ flex: 1, justifyContent: "center", gap: 12 }}>
        <Heading center>Nothing here.</Heading>
        <Text muted center>
          That link doesn&apos;t go anywhere in the app. The games are still where you left them.
        </Text>
      </View>
      <Button size="lg" onPress={goHome}>
        Back to the games
      </Button>
    </Screen>
  );
}

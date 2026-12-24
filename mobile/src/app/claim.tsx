import { useLocalSearchParams } from "expo-router";

import { Claim } from "~/features/checkin/claim";

export default function ClaimRoute() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  return <Claim key={token} token={token ? String(token) : null} />;
}

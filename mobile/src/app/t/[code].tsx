import { useLocalSearchParams } from "expo-router";

import { CheckIn } from "~/features/checkin/check-in";

export default function Table() {
  const p = useLocalSearchParams<{ code: string; k?: string; s?: string }>();
  // a new scan while this is open only changes the params, so the key starts a new check-in
  return <CheckIn key={`${p.code}|${p.k}|${p.s}`} code={String(p.code).toUpperCase()} tableKey={p.k ? String(p.k) : null} />;
}

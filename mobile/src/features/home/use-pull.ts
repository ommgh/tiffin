import { useState } from "react";

/** Pull to refresh: the spinner stays until load settles. load must not reject. */
export function usePull(load: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = () => {
    setRefreshing(true);
    void load().then(() => setRefreshing(false));
  };
  return { refreshing, onRefresh };
}

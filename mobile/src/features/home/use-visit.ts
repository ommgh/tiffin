import { useEffect, useState } from "react";

import { activeVisit, usePlayer, type VenueInfo, type Visit } from "~/lib/store";

/**
  The visit that is running and its cafe. It wakes up once, when the visit ends, rather than on a
  clock, so the screens using it don't redraw every minute.
*/
export function useVisit(): { visit: Visit; venue: VenueInfo } | null {
  const p = usePlayer();
  const [now, setNow] = useState(() => Date.now());
  const end = p?.visit?.expiresAt ?? 0;
  useEffect(() => {
    if (!end) return;
    const id = setTimeout(() => setNow(Date.now()), Math.max(0, end - Date.now()) + 50);
    return () => clearTimeout(id);
  }, [end]);
  const visit = activeVisit(p, now);
  const venue = visit && p?.venueInfo[visit.venueId];
  return visit && venue ? { visit, venue } : null;
}

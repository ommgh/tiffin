import type { VenueInfo } from "~/lib/store";

/** The best treat these studs cover, and the next one up. Shut-off treats don't count. */
export function treatsFor(info: VenueInfo, studs: number) {
  const menu = info.venue.rewards.filter((r) => r.active !== false).sort((a, b) => a.cost - b.cost);
  return {
    ready: menu.filter((r) => r.cost <= studs).at(-1) ?? null,
    next: menu.find((r) => r.cost > studs) ?? null,
  };
}

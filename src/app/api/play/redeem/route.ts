import { redeem } from "@/server/core/players";
import { body, ok, withPlayer } from "@/server/http";

export async function POST(req: Request) {
  const b = await body<{ venueId?: string; rewardId?: string }>(req);
  return withPlayer(req, async (db, id) => ok(await redeem(db, id, String(b.venueId ?? ""), String(b.rewardId ?? ""))));
}

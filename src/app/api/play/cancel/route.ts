import { cancelRedemption } from "@/server/core/players";
import { body, ok, withPlayer } from "@/server/http";

export async function POST(req: Request) {
  const b = await body<{ id?: string }>(req);
  return withPlayer(req, async (db, id) => ok(await cancelRedemption(db, id, String(b.id ?? ""))));
}

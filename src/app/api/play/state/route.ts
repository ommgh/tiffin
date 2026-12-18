import { loadState } from "@/server/core/players";
import { ok, withPlayer } from "@/server/http";

export async function GET(req: Request) {
  return withPlayer(req, async (db, id) => ok(await loadState(db, id)));
}

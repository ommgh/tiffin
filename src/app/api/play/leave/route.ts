import { endVisit } from "@/server/core/players";
import { ok, withPlayer } from "@/server/http";

export async function POST(req: Request) {
  return withPlayer(req, async (db, id) => ok(await endVisit(db, id)));
}

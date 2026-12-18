import { checkIn } from "@/server/core/players";
import { body, ok, withPlayer } from "@/server/http";

export async function POST(req: Request) {
  const b = await body<{ code?: string }>(req);
  return withPlayer(req, async (db, id) => ok(await checkIn(db, id, String(b.code ?? "").slice(0, 12))));
}

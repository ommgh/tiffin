import { setName } from "@/server/core/players";
import { body, ok, withPlayer } from "@/server/http";

export async function POST(req: Request) {
  const b = await body<{ name?: string }>(req);
  return withPlayer(req, async (db, id) => ok(await setName(db, id, String(b.name ?? ""))));
}

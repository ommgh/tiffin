import { recordRun, type RunInput } from "@/server/core/players";
import { body, fail, ok, withPlayer } from "@/server/http";

export async function POST(req: Request) {
  const b = await body<RunInput>(req);
  return withPlayer(req, async (db, id) => {
    const out = await recordRun(db, id, b);
    return out ? ok(out) : fail(400, "Unknown game.");
  });
}

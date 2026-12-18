import { issueTicket } from "@/server/core/checks";
import { body, fail, ok, withPlayer } from "@/server/http";

/** A game is starting: issue its ticket and seed. body: { game } */
export async function POST(req: Request) {
  const b = await body<{ game?: unknown }>(req);
  return withPlayer(req, async (db, id) => {
    const t = await issueTicket(db, id, String(b.game ?? ""));
    return t ? ok(t) : fail(400, "Unknown game.");
  });
}

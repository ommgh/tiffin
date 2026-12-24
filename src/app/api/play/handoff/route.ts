import { startHandoff } from "@/server/core/account";
import { fail, ok, withPlayer } from "@/server/http";

/** A guest wants their studs on another device: a signed token, good for 15 minutes. */
export async function POST(req: Request) {
  return withPlayer(req, async (db, id) => {
    const r = await startHandoff(db, id);
    return r.ok ? ok({ token: r.token }) : fail(r.status, r.reason);
  });
}

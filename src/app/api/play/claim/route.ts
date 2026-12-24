import { claimGuest } from "@/server/core/account";
import { loadState } from "@/server/core/players";
import { body, fail, ok, withPlayer } from "@/server/http";

/** Move a guest's studs into this account. body: { token } from /api/play/handoff. 409: already moved. */
export async function POST(req: Request) {
  const b = await body<{ token?: unknown }>(req);
  return withPlayer(req, async (db, id) => {
    const r = await claimGuest(db, id, b.token);
    return r.ok ? ok(await loadState(db, id)) : fail(r.status, r.reason);
  });
}

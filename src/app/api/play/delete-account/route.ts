import { deleteAccount } from "@/server/core/account";
import { endSession, fail, ok, withPlayer } from "@/server/http";

/** Delete the caller's account and personal data. Can't be undone, so the app asks first. */
export async function POST(req: Request) {
  return withPlayer(req, async (db, id) => {
    const r = await deleteAccount(db, id);
    if (!r.ok) return fail(r.status, r.reason);
    await endSession(req);
    return ok({ ok: true });
  });
}

import { openCodes, recentConfirmed } from "@/server/core/console";
import { ok, withStaff } from "@/server/http";

export async function GET(req: Request) {
  return withStaff(req, async (db, _u, m) => {
    const [open, confirmed] = await Promise.all([openCodes(db, m.venueId), recentConfirmed(db, m.venueId)]);
    return ok({ open, confirmed });
  });
}

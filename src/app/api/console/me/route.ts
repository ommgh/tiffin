import { membershipOf, venueSummary } from "@/server/core/console";
import { ok, withAccount } from "@/server/http";

export async function GET(req: Request) {
  return withAccount(req, async (db, user) => {
    const m = await membershipOf(db, user.id);
    const venue = m ? await venueSummary(db, m.venueId) : null;
    return ok({ user: { name: user.name, email: user.email }, role: m?.role ?? null, venue });
  });
}

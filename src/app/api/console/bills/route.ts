import { eq } from "drizzle-orm";

import { venues } from "@/server/db/schema";
import { addBill, recentBills, sanitizeSpendCard, saveSpendCard } from "@/server/core/spend";
import { body, ok, withStaff } from "@/server/http";

/** The spend card's rules and the latest bills. */
export async function GET(req: Request) {
  return withStaff(req, async (db, _u, m) => {
    const [v] = await db.select({ spendCard: venues.spendCard }).from(venues).where(eq(venues.id, m.venueId));
    return ok({ card: sanitizeSpendCard(v?.spendCard), bills: await recentBills(db, m.venueId), role: m.role });
  });
}

/** Staff add a bill: { code, amount } */
export async function POST(req: Request) {
  const b = await body<{ code?: unknown; amount?: unknown }>(req);
  return withStaff(req, async (db, u, m) => ok(await addBill(db, m.venueId, u.id, b.code, b.amount)));
}

/** Owner only: the card's rules. */
export async function PUT(req: Request) {
  const b = await body(req);
  return withStaff(req, async (db, _u, m) => ok({ card: await saveSpendCard(db, m.venueId, b) }), { owner: true });
}

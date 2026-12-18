import { eq } from "drizzle-orm";

import { venues } from "@/server/db/schema";
import { consoleBoards, givePrize, isMonth, monthOf, prevMonth, sanitizeBoard, saveBoard } from "@/server/core/boards";
import { body, ok, withStaff } from "@/server/http";

/** This month's boards and last month's prize places. ?month=YYYY-MM picks another month. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("month");
  return withStaff(req, async (db, _u, m) => {
    const [v] = await db.select({ board: venues.board }).from(venues).where(eq(venues.id, m.venueId));
    const rules = sanitizeBoard(v?.board);
    const current = monthOf(new Date());
    const previous = prevMonth(current);
    const month = isMonth(q) ? q : current;
    return ok({
      rules,
      current,
      previous,
      month,
      boards: await consoleBoards(db, m.venueId, month, Math.max(5, rules.winners)),
      lastMonth: month === current ? await consoleBoards(db, m.venueId, previous, rules.winners) : null,
      role: m.role,
    });
  });
}

/** Owner only: prize rules. */
export async function PUT(req: Request) {
  const b = await body(req);
  return withStaff(req, async (db, _u, m) => ok({ rules: await saveBoard(db, m.venueId, b) }), { owner: true });
}

/** Mark a prize handed over: { month, game, position } */
export async function POST(req: Request) {
  const b = await body<{ month?: unknown; game?: unknown; position?: unknown }>(req);
  return withStaff(req, async (db, u, m) => ok(await givePrize(db, m.venueId, u.id, b.month, b.game, b.position)));
}

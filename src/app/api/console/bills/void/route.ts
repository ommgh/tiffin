import { voidBill } from "@/server/core/spend";
import { body, ok, withStaff } from "@/server/http";

/** Undo a bill typed by mistake: { id } */
export async function POST(req: Request) {
  const b = await body<{ id?: unknown }>(req);
  return withStaff(req, async (db, u, m) => ok(await voidBill(db, m.venueId, u.id, String(b.id ?? ""))));
}

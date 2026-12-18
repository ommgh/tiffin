import { confirmCode } from "@/server/core/console";
import { body, ok, withStaff } from "@/server/http";

export async function POST(req: Request) {
  const b = await body<{ code?: string }>(req);
  return withStaff(req, async (db, u, m) => ok(await confirmCode(db, m.venueId, String(b.code ?? ""), u.id)));
}

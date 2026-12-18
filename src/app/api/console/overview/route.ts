import { overview } from "@/server/core/console";
import { ok, withStaff } from "@/server/http";

export async function GET(req: Request) {
  return withStaff(req, async (db, _u, m) => ok(await overview(db, m.venueId)));
}

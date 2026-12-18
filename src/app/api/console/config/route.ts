import { getVenue, saveConfig } from "@/server/core/venues";
import { body, fail, ok, withStaff } from "@/server/http";

export async function GET(req: Request) {
  return withStaff(req, async (db, _u, m) => {
    const v = await getVenue(db, m.venueId);
    if (!v) return fail(404, "Cafe not found.");
    return ok({ venue: { id: v.row.id, name: v.row.name, prefix: v.row.prefix }, config: v.config, role: m.role });
  });
}

export async function PUT(req: Request) {
  const b = await body(req);
  return withStaff(
    req,
    async (db, _u, m) => {
      const config = await db.transaction((tx) => saveConfig(tx, m.venueId, b));
      return ok({ config });
    },
    { owner: true },
  );
}

import { createVenueFor } from "@/server/core/console";
import { body, ok, withAccount } from "@/server/http";

/** First run after sign-up: make the cafe. */
export async function POST(req: Request) {
  const b = await body<{ name?: string; area?: string }>(req);
  return withAccount(req, async (db, user) => {
    const v = await createVenueFor(db, user.id, { name: String(b.name ?? ""), area: String(b.area ?? "") });
    return ok({ venue: { id: v.row.id, name: v.row.name, prefix: v.row.prefix }, config: v.config });
  });
}

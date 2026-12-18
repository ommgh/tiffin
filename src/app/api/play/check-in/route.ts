import { checkIn } from "@/server/core/players";
import { body, ok, withPlayer } from "@/server/http";

/** body: { code, k?, position?: { lat, lng, acc }, skipLocation? } */
export async function POST(req: Request) {
  const b = await body<{ code?: string; k?: unknown; position?: unknown; skipLocation?: unknown }>(req);
  return withPlayer(req, async (db, id) =>
    ok(
      await checkIn(db, id, {
        code: String(b.code ?? "").slice(0, 12),
        key: b.k,
        position: b.position,
        skipLocation: b.skipLocation === true,
      }),
    ),
  );
}

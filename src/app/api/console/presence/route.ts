import { presenceOf, rotateTableSecret, setLocation } from "@/server/core/console";
import { body, fail, ok, withStaff } from "@/server/http";

/** Table QR keys and the cafe's map pin. */
export async function GET(req: Request) {
  return withStaff(req, async (db, _u, m) => {
    const p = await presenceOf(db, m.venueId);
    return p ? ok(p) : fail(404, "Cafe not found.");
  });
}

/** Owner only: save or clear the map pin. body: { lat, lng, radiusM } or { clear: true } */
export async function PUT(req: Request) {
  const b = await body(req);
  return withStaff(
    req,
    async (db, _u, m) => {
      const p = await setLocation(db, m.venueId, b);
      return p ? ok(p) : fail(400, "That isn't a place on the map. Check the numbers and try again.");
    },
    { owner: true },
  );
}

/** Owner only: make new QR codes. Every printed card stops paying. */
export async function POST(req: Request) {
  return withStaff(
    req,
    async (db, _u, m) => {
      const p = await rotateTableSecret(db, m.venueId);
      return p ? ok(p) : fail(404, "Cafe not found.");
    },
    { owner: true },
  );
}

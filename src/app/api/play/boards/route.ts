import { BOARD_GAMES, guestBoard, isBoard, monthOf, myWins, OVERALL } from "@/server/core/boards";
import { fail, ok, withPlayer } from "@/server/http";

/** This month's board at a cafe: ?venueId=&game= (a solo game id or "overall") */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const venueId = String(q.get("venueId") ?? "");
  const game = String(q.get("game") ?? OVERALL);
  if (!venueId || !isBoard(game)) return fail(400, "Pick a cafe and a game.");
  return withPlayer(req, async (db, me) => {
    const now = new Date();
    const [board, wins] = await Promise.all([guestBoard(db, venueId, game, monthOf(now), me), myWins(db, venueId, me, now)]);
    return ok({ board, wins, games: [OVERALL, ...BOARD_GAMES] });
  });
}

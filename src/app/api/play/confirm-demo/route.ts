import { confirmAtDemo } from "@/server/core/players";
import { body, ok, withPlayer } from "@/server/http";

export async function POST(req: Request) {
  const b = await body<{ id?: string }>(req);
  return withPlayer(req, async (db, id) => ok(await confirmAtDemo(db, id, String(b.id ?? ""))));
}

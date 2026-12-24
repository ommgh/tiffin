import { parseTableLink, tablePath } from "~/lib/table-link";

/** Table links from outside (the phone's camera, a chat) become a fresh check-in, even for the table already open. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  // only full links: a bare word here is not a typed table code
  const link = path.includes("://") ? parseTableLink(path) : null;
  return link ? tablePath(link) : path;
}

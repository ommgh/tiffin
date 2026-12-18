/*
  Whether this build talks to the Tiffin server (Postgres on Neon, Better Auth) or keeps
  everything on the device as the first demo did. Set NEXT_PUBLIC_TIFFIN_BACKEND=on together with
  DATABASE_URL and BETTER_AUTH_SECRET; without it every screen runs in on-device demo mode.
*/
export const serverMode = process.env.NEXT_PUBLIC_TIFFIN_BACKEND === "on";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** JSON request to our own API, with the session cookie. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(path, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers: init.body === undefined ? undefined : { "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: "same-origin",
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? "Something went wrong. Try again.");
  return data as T;
}

import { authClient, sessionCookie } from "./auth";
import { API_URL } from "./config";

export class ApiError extends Error {
  constructor(
    /** 0 when the server couldn't be reached at all */
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 20_000;

async function request<T>(path: string, body: unknown): Promise<T> {
  let r;
  try {
    // Better Auth's fetch sends the stored session cookie and keeps the renewed one the server sends
    // back, so a guest who plays every week is never signed out (and never loses their studs)
    r = await authClient.$fetch<T>(`${API_URL}${path}`, {
      method: body === undefined ? "GET" : "POST",
      body: body === undefined ? undefined : (body as Record<string, unknown>),
      timeout: TIMEOUT_MS,
    });
  } catch {
    throw new ApiError(0, "Can't reach Tiffin. Check your connection and try again.");
  }
  if (r.error) throw new ApiError(r.error.status, (r.error as { error?: string }).error ?? "Something went wrong. Try again.");
  return r.data as T;
}

let signingIn: Promise<void> | null = null;

/** Start a guest session. Shared, so parallel calls never make two guests. */
function guestSession(): Promise<void> {
  signingIn ??= (async () => {
    // the server no longer knows this session (account deleted or moved): drop it, or it won't let a new guest in
    if (await sessionCookie()) await authClient.signOut().catch(() => {});
    const r = await authClient.signIn.anonymous();
    if (r.error) throw new ApiError(r.error.status || 0, r.error.message ?? "Couldn't start a guest session.");
  })()
    .finally(() => {
      signingIn = null;
    });
  return signingIn;
}

/** Call the Tiffin API (POST when there is a body). With no session yet, signs in as a guest first and tries once more. */
export async function api<T>(path: string, body?: unknown): Promise<T> {
  try {
    return await request<T>(path, body);
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    await guestSession();
    return request<T>(path, body);
  }
}

export const reasonOf = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

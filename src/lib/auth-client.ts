"use client";

import { anonymousClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/** Better Auth in the browser: guest sign-in for players, email and password for cafe staff. */
export const authClient = createAuthClient({ plugins: [anonymousClient()] });

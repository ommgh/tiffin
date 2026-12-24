import { expoClient } from "@better-auth/expo/client";
import { anonymousClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import * as SecureStore from "expo-secure-store";

import { API_URL, SCHEME } from "./config";

/** Better Auth on the phone. The session cookie lives in the keychain / keystore, not in a cookie jar. */
export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [anonymousClient(), expoClient({ scheme: SCHEME, storagePrefix: "tiffin", storage: SecureStore })],
});

/** The stored session as a Cookie header value ("" when signed out). */
export const sessionCookie = async (): Promise<string> => (await authClient.getCookie()) ?? "";

# Tiffin mobile app

The optional Tiffin app for guests: Expo SDK 58, expo-router, TypeScript. How it fits together is in the "Mobile app" section of [../AGENTS.md](../AGENTS.md).

## Run it

You need a development build on your phone or emulator. Builds are made on EAS, never locally:

```bash
pnpm install
pnpm build:dev      # once, and again when native packages change
pnpm start          # then open the dev build
```

To use a local server instead of the live one:

```bash
# in the repo root, with DATABASE_URL, BETTER_AUTH_SECRET and NEXT_PUBLIC_TIFFIN_BACKEND=on set
pnpm dev
# in mobile/
EXPO_PUBLIC_API_URL=http://localhost:3000 pnpm start
adb reverse tcp:3000 tcp:3000   # Android: lets the phone reach your machine
```

## Check it

```bash
pnpm typecheck && pnpm lint && pnpm run doctor
```

After changing the boards' styles or the game sounds in the web app, run `pnpm game-assets`.

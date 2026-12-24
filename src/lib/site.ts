export const site = {
  name: "Tiffin",
  tagline: "Small games between bites.",
  description:
    "Tiffin puts quick solo, duo and table games on the QR code at every cafe table. Guests play while they wait and earn studs the cafe swaps for real treats.",
  // Placeholder until the domain is registered. Change it in one place here.
  url: "https://playtiffin.com",
  contactEmail: "hello@playtiffin.com",
  // The demo table the landing page QR opens. Points at the live preview until the domain is registered.
  demoTableUrl: "https://playtiffin.vercel.app/t/CK07",
  // Store pages of the mobile app. Null until it is in that store; nothing about the app shows while both are null.
  app: { ios: null, android: null } as { ios: string | null; android: string | null },
};

/** The mobile app's Android package and iOS bundle id. */
export const APP_ID = "com.zudlab.tiffin";

import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Play",
  description: "Small games between bites. Play at your table, earn studs, swap them for treats.",
  appleWebApp: { capable: true, title: "Tiffin", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f4f1" },
    { media: "(prefers-color-scheme: dark)", color: "#121316" },
  ],
};

export default function PlayLayout({ children }: LayoutProps<"/play">) {
  return <div className="tf-player flex min-h-dvh flex-1 flex-col">{children}</div>;
}

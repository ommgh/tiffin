import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Play",
  description: "Small games between bites. Play at your table, earn studs, swap them for treats.",
  appleWebApp: { capable: true, title: "Tiffin", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  // light by default; the theme switch doesn't change the browser bar
  themeColor: "#f5f4f1",
};

export default function PlayLayout({ children }: LayoutProps<"/play">) {
  return <div className="tf-player flex min-h-dvh flex-1 flex-col">{children}</div>;
}

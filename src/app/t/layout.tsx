import type { Viewport } from "next";

export const viewport: Viewport = { viewportFit: "cover" };

export default function TableLayout({ children }: LayoutProps<"/t">) {
  return <div className="tf-player flex min-h-dvh flex-1 flex-col">{children}</div>;
}

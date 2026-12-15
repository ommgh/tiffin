import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tiffin",
    short_name: "Tiffin",
    description: "Small games between bites. Play at your table, earn studs, swap them for treats.",
    start_url: "/play",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f5f4f1",
    theme_color: "#f5f4f1",
    icons: [{ src: "/brand/tiffin-app-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}

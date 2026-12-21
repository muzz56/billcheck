import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BillCheck",
    short_name: "BillCheck",
    description: "See what changed on your phone or internet bill, and get it removed.",
    start_url: "/",
    display: "standalone",
    background_color: "#0d1517",
    theme_color: "#0d1517",
    id: "/",
    scope: "/",
    categories: ["finance", "utilities"],
    icons: [
      { src: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      { src: "/icons/icon-192.png", type: "image/png", sizes: "192x192", purpose: "any" },
      { src: "/icons/icon-512.png", type: "image/png", sizes: "512x512", purpose: "any" },
      { src: "/icons/maskable-512.png", type: "image/png", sizes: "512x512", purpose: "maskable" },
    ],
  };
}

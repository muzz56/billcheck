import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BillCheck",
    short_name: "BillCheck",
    description: "Find avoidable fees on your phone, internet, TV and utility bills.",
    start_url: "/",
    display: "standalone",
    background_color: "#0d1517",
    theme_color: "#0d1517",
    icons: [
      { src: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      { src: "/apple-icon", type: "image/png", sizes: "180x180" },
    ],
  };
}

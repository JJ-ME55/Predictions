import type { MetadataRoute } from "next";

// Add to home screen: the swipe feed opens full-screen like an app, on the slate background.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Evens",
    short_name: "Evens",
    description: "Pick a side on any live game in one swipe. Jupiter prediction markets, signed in your own wallet.",
    start_url: "/chaos",
    display: "standalone",
    background_color: "#0d151e",
    theme_color: "#0d151e",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

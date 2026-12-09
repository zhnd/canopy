import type { MetadataRoute } from "next";

// The web app manifest, so the browser can install Canopy as a desktop app
// (Chrome / Edge: install icon in the address bar or the menu; Safari: Add to Dock).
// No service worker: everything Canopy shows comes from the local server, so
// an offline copy would show nothing, and a cached page shell would outlive
// the binary it came from.

// required by the static export (`output: "export"`), which has no route handlers at run time
export const dynamic = "force-static";

// `pnpm dev` (port 3300) is another origin, so it installs as a second app: tell them apart
const NAME = process.env.NODE_ENV === "production" ? "Canopy" : "Canopy (dev)";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: NAME,
    short_name: NAME,
    description: "Read what your agents changed, across every worktree",
    start_url: "/",
    scope: "/",
    // The title bar takes the place of the window's own (window controls overlay);
    // browsers without it fall back to a plain standalone window.
    display: "standalone",
    display_override: ["window-controls-overlay"],
    // The light canvas. A manifest has no dark variant, so in dark mode a new window
    // shows it for a moment before the page loads; the page's theme-color meta tags
    // follow the system theme.
    background_color: "#efeff1",
    theme_color: "#efeff1",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

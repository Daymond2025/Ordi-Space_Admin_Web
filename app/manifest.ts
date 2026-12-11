import type { MetadataRoute } from "next";

/** Rend l'Admin installable (ordinateur et téléphone), comme les autres apps Ordi'Space. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ordi'Space Admin",
    short_name: "Admin",
    description: "Administration Ordi'Space.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    lang: "fr",
    background_color: "#f2f5fa",
    theme_color: "#1d63e0",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}

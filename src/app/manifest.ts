import type { MetadataRoute } from "next";

/** Um só para os dois idiomas: `start_url` é o endereço sem prefixo, que escolhe pelo navegador. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cimbre",
    short_name: "Cimbre",
    start_url: "/",
    display: "standalone",
    background_color: "#e4eaf2",
    theme_color: "#e4eaf2",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

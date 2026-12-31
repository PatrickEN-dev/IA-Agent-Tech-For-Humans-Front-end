import type { MetadataRoute } from "next";

/** Um só para os dois idiomas: `start_url` é o endereço sem prefixo, que escolhe pelo navegador. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Banco Ágil",
    short_name: "Banco Ágil",
    start_url: "/",
    display: "standalone",
    background_color: "#d5d9d4",
    theme_color: "#d5d9d4",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

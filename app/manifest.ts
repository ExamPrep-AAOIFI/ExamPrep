import type { MetadataRoute } from "next";

/** Web app manifest: lets students add StudyHub to their home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StudyHub",
    short_name: "StudyHub",
    description: "Shari'ah Standards, made clear.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F6F1E7",
    theme_color: "#0F6E56",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PNCONs – Quản lý mua bán & kho",
    short_name: "PNCONs",
    description: "Đơn mua / bán, tồn kho, chi tiêu công trình",
    start_url: "/",
    display: "standalone",
    background_color: "#f1f5f9",
    theme_color: "#0b1a33",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Calendário — planejamento de atividades",
    short_name: "Calendário",
    description: "Visão anual pelos destaques, cada dia em detalhe.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5efc6",
    theme_color: "#f5efc6",
    lang: "pt-BR",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}


import type { Metadata } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import SiteMenu from "@/app/components/SiteMenu";

export const metadata: Metadata = {
  title: "Riding Friends — Ne roule plus jamais seul",
  description:
    "Rencontre des riders, organise des balades et trouve la trottinette qui te correspond.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Riding Friends",
    statusBarStyle: "black-translucent"
  }
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        <SiteMenu />
        {children}
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Doto, Host_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { DesignArrives } from "@/design/arrive";
import { Arrive } from "@/kit/Arrive";
import { Shell } from "./chrome";
import { LanguageRuntime } from "./language";
import { share, site } from "./site";
import "./globals.css";
import "./pages.css";

const text = Host_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-text", display: "swap" });
// Doto draws every figure with dots. ROND turns the dots from squares into circles.
const figure = Doto({ subsets: ["latin"], axes: ["ROND"], variable: "--font-figure", display: "swap" });

const title = "PixelProof — Compare screenshots and highlight changed pixels";
export const metadata: Metadata = {
  metadataBase: new URL(site.address),
  title,
  description: site.description,
  alternates: { canonical: "/" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "any" }], apple: "/icons/apple.png" },
  openGraph: { ...share, images: [...share.images], title, description: site.description, url: site.address },
  twitter: { card: "summary_large_image", title, description: site.description, images: ["/social/en.png"] },
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1e2026" },
  ],
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${text.variable} ${figure.variable}`} suppressHydrationWarning>
      <head>
        <DesignArrives here="new" />
      </head>
      <body>
        <Arrive />
        <Shell>{children}</Shell>
        <LanguageRuntime />
      </body>
    </html>
  );
}

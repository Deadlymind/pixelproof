import type { Metadata } from "next";

export const site = {
  id: "pixelproof",
  name: "PixelProof",
  address: "https://pixelproof.deadlymind.com",
  source: "https://github.com/Deadlymind/pixelproof",
  description: "Find every difference between two screenshots. PixelProof numbers the changed areas, leaves out the clock, lines up what has shifted and compares whole folders. Nothing is uploaded.",
} as const;

/** The pages in the header, the menu and the command palette. */
export const pages = [
  { href: "/editor/", title: "Editor" },
  { href: "/guide/", title: "How it works" },
  { href: "/faq/", title: "FAQ" },
  { href: "/privacy/", title: "Privacy" },
] as const;

const picture = { url: "/social/en.png", width: 1200, height: 630, alt: "PixelProof" };
export const share = { siteName: site.name, type: "website", images: [picture] } as const;

export function pageMetadata(path: string, title: string, description: string): Metadata {
  const full = `${title} · ${site.name}`;
  return {
    title: full,
    description,
    alternates: { canonical: path },
    openGraph: { ...share, images: [picture], title: full, description, url: path },
    twitter: { card: "summary_large_image", title: full, description, images: ["/social/en.png"] },
  };
}

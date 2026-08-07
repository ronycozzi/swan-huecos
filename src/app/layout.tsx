import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { siteUrl } from "@/lib/site-url";
import { getSiteContent } from "@/lib/queries/site-content";

const display = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});

const body = Plus_Jakarta_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

/** Capa tipográfica utilitaria — precios, duraciones, timestamps, chrome
 * numérico. Contraste deliberado contra el serif editorial: "editorial vs.
 * preciso", no una tercera fuente decorativa. */
const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  const title = `Swan Estética — ${content.hero.title}`;
  const description = content.hero.subtitle;

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: title,
      template: "%s · Swan Estética",
    },
    description,
    openGraph: {
      title,
      description,
      type: "website",
      locale: "es",
      siteName: "Swan Estética",
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-bg-primary text-text-primary font-body">
        {/* Tactile film grain — pure CSS/SVG, no asset, no JS. `fixed` keeps it
            out of the body's own flex layout entirely. */}
        <div aria-hidden className="grain-overlay pointer-events-none fixed inset-0 z-[999] opacity-[0.05]" />
        {children}
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { BottomNav } from "@/components/layout/BottomNav";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { copy } from "@/lib/copy";
import "./globals.css";

// Font variabili: i pesi (Inter 400–500, Space Grotesk 600–700) si scelgono con le classi.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${copy.site.name} · ${copy.site.tagline}`,
    template: `%s · ${copy.site.name}`,
  },
  description: copy.site.description,
  applicationName: copy.site.name,
};

export const viewport: Viewport = {
  themeColor: "#0F0E0D",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <Header />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <Footer />
        <BottomNav />
      </body>
    </html>
  );
}

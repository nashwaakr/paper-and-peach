import type { Metadata } from "next";
import { Inter_Tight, Inter } from "next/font/google";
import { Navbar } from "@/components/layout/Navbar";
import { SiteFooter } from "@/components/layout/SiteFooter";
import "./globals.css";

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Paper & Peach | Creative Brand",
  description: "Custom sticker packs, pins, and creative photobooth experience.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/icon.png", sizes: "512x512", type: "image/png" }],
    shortcut: "/favicon.ico",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      className={`${interTight.variable} ${inter.variable} h-full w-full max-w-full overflow-x-clip antialiased`}
    >
      <body className="min-h-full w-full max-w-full overflow-x-clip flex flex-col bg-[var(--paper)] text-[var(--ink)]">
        <Navbar />
        <div className="flex-1 flex flex-col w-full max-w-full min-w-0">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}

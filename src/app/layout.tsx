import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { getPublicSiteOrigin } from "@/lib/tibos";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(getPublicSiteOrigin()),
  title: {
    default: "Tiboverse — One Tibo. Infinite possibilities.",
    template: "%s | Tiboverse",
  },
  description:
    "An unofficial community-built internet experiment exploring variations of a single photograph. One Tibo. Infinite possibilities.",
  openGraph: {
    title: "Tiboverse — One Tibo. Infinite possibilities.",
    description:
      "Somewhere in the multiverse, there is another Tibo. Explore variations of the exact same photograph.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Tiboverse — One Tibo. Infinite possibilities.",
    description:
      "One photograph. Infinite alternate realities. An unofficial community internet experiment.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-screen bg-[#f7f5f0] text-[#171614] font-sans antialiased flex flex-col">
        {children}
        <Analytics />
      </body>
    </html>
  );
}

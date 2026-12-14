import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { MotionProvider } from "@/components/MotionProvider";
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

export const viewport: Viewport = {
  themeColor: "#F7F5F0",
  colorScheme: "light",
};

export const metadata: Metadata = {
  metadataBase: new URL(getPublicSiteOrigin()),
  applicationName: "tiboverse.",
  title: {
    default: "tiboverse. — One Tibo. Infinite possibilities.",
    template: "%s | tiboverse.",
  },
  description:
    "An unofficial community-built internet experiment exploring variations of a single photograph. One Tibo. Infinite possibilities.",
  keywords: [
    "tiboverse",
    "tibo",
    "tibo prime",
    "multiverse",
    "community gallery",
    "developer culture",
    "open source",
  ],
  authors: [{ name: "Tiboverse Contributors" }],
  creator: "Tiboverse Community",
  publisher: "Tiboverse",
  category: "art",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "tiboverse.",
    title: "tiboverse. — One Tibo. Infinite possibilities.",
    description:
      "Somewhere in the multiverse, there is another Tibo. Explore variations of the exact same photograph.",
  },
  twitter: {
    card: "summary_large_image",
    title: "tiboverse. — One Tibo. Infinite possibilities.",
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
        <MotionProvider>{children}</MotionProvider>
        <Analytics />
      </body>
    </html>
  );
}

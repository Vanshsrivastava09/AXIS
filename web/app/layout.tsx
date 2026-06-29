import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "@/app/globals.css";
import { Providers } from "@/components/providers/providers";
import { Toaster } from "@/components/ui/toast";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "AXIS — AI Chief of Staff",
    template: "%s | AXIS",
  },
  description:
    "A premium SaaS foundation for AXIS, the AI Chief of Staff for ambitious teams and individuals.",
  keywords: ["AXIS", "AI chief of staff", "productivity", "mission planning", "focus"],
  openGraph: {
    title: "AXIS — AI Chief of Staff",
    description: "Turn your daily chaos into a mission you can actually finish.",
    type: "website",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "AXIS — AI Chief of Staff",
    description: "Turn your daily chaos into a mission you can actually finish.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#050612",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
        >
          Skip to content
        </a>
        <Providers>
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}

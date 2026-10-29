import type { Metadata, Viewport } from "next";
import { Poppins, Playfair_Display } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "7h3kn0w3r Coffee — Your Daily Dose of Discovery",
  description:
    "7h3kn0w3r Coffee — a premium specialty coffee house. Browse the menu, order your favorite cup, and track it from pending to ready. Discover your perfect cup.",
  keywords: [
    "7h3kn0w3r Coffee",
    "specialty coffee",
    "espresso",
    "latte",
    "coffee shop",
    "order coffee online",
  ],
  authors: [{ name: "7h3kn0w3r Coffee" }],
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "7h3kn0w3r Coffee",
    description: "Your Daily Dose of Discovery — premium specialty coffee, order & track in real time.",
    siteName: "7h3kn0w3r Coffee",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#2B1B16",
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
      <body
        className={`${poppins.variable} ${playfair.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}

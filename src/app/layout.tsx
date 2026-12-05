import type { Metadata } from "next";
import { Schibsted_Grotesk, IBM_Plex_Mono, Big_Shoulders } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { Providers } from "./providers";

const text = Schibsted_Grotesk({ variable: "--font-text", subsets: ["latin"] });
const figures = IBM_Plex_Mono({ variable: "--font-figures", subsets: ["latin"], weight: ["400", "500", "600"] });
const display = Big_Shoulders({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://gameday-sigma.vercel.app"),
  title: "Evens — pick a side on any live game",
  description:
    "Jupiter's sports prediction markets laid out like a fixture list. Back a side from $5 in your own wallet and send the pick to a mate, who can take the other side.",
  openGraph: {
    title: "Evens",
    description: "Jupiter's sports markets as a fixture list. Back a side from $5 in your own wallet, then send the pick to a mate.",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${text.variable} ${figures.variable} ${display.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <div className="atmosphere" aria-hidden />
        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Silkscreen, VT323 } from "next/font/google";
import "./globals.css";

const pixelUi = VT323({ variable: "--font-ui", subsets: ["latin", "latin-ext"], weight: "400" });
const display = VT323({ variable: "--font-display", subsets: ["latin", "latin-ext"], weight: "400" });
const mono = Silkscreen({ variable: "--font-mono", subsets: ["latin", "latin-ext"], weight: ["400", "700"] });
const serif = VT323({ variable: "--font-serif", subsets: ["latin", "latin-ext"], weight: "400" });

const description = "A stealth game about Zcash's shielded pool. Sink your coins into the river and surface them where the Watcher can't tie them to you.";

export const metadata: Metadata = {
  title: "Trace & Shield",
  description,
  openGraph: { title: "Trace & Shield", description, type: "website" },
  twitter: { card: "summary_large_image", title: "Trace & Shield", description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${pixelUi.variable} ${display.variable} ${mono.variable} ${serif.variable}`}>
      <body>{children}</body>
    </html>
  );
}

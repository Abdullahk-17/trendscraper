import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trendrail: what London and New York are buying",
  description:
    "Daily bestseller tracking of Zara, Bershka, ASOS, Abercrombie & Fitch, Urban Outfitters and American Eagle, for Pakistani fashion brands.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

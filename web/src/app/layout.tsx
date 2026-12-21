import type { Metadata } from "next";
import "./globals.css";
import DemoSwitchServer from "@/components/DemoSwitchServer";

export const metadata: Metadata = {
  title: "Trendrail: what London and New York are buying",
  description:
    "Daily bestseller tracking of leading international fashion retailers, for Pakistani fashion brands.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <DemoSwitchServer />
      </body>
    </html>
  );
}

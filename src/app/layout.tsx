import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Digital Recruitment",
  description: "Satu login untuk SLA Network, Productivity RO, dan ORS",
  icons: { icon: "/logo.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

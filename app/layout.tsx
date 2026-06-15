import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Campus Intelligence Dashboard",
  description:
    "A unified campus dashboard with an AI assistant that routes natural-language questions to independent MCP servers — library, cafeteria, events, and academics — in real time.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

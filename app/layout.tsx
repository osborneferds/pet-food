import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Paws & Feasts | Pet Food Store",
  description: "Quality food and treats for the pets you love."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

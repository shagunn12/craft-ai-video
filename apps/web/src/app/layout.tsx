import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "craft AI video",
  description: "Your workspace for thoughtful explainer videos",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

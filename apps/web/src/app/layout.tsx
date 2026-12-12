import type { Metadata } from "next";
import "./globals.css";
import { StudioShell } from "../components/studio";
export const metadata: Metadata = {
  title: "craft AI video",
  description: "Your workspace for thoughtful explainer videos",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <StudioShell>{children}</StudioShell>
      </body>
    </html>
  );
}

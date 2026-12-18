import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import { AccentSync } from "@/components/AccentSync";
import { ACCENT_BOOT_SCRIPT } from "@/lib/appearance";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DAYQUEST",
  description: "Your daily quest: missions, focus sessions, XP and a companion that grows with you.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // v1 ships only the Minimal theme. The accent variant (§11.3) is set from a
    // cookie before first paint, so the shell stays prerendered; the script
    // changes <html>, hence suppressHydrationWarning.
    <html lang="en" data-theme="minimal" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ACCENT_BOOT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <Suspense fallback={null}>
          <AccentSync />
        </Suspense>
      </body>
    </html>
  );
}

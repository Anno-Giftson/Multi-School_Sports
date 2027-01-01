import type { Metadata } from "next";
import { siteUrl } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "District Sports", template: "%s · District Sports" },
  description: "Multi-school district athletics platform.",
  applicationName: "District Sports",
  openGraph: { type: "website", siteName: "District Sports" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">{children}</body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BOOKVERSE — Read deeply. Remember more.",
  description: "A beautiful PDF reading room with notes, page turns, and an AI study companion grounded in your book.",
  applicationName: "BOOKVERSE",
  icons: {
    icon: [{ url: "/bookverse-icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/bookverse-192.png", sizes: "192x192", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "BOOKVERSE",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#30291f",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

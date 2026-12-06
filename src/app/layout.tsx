import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BOOKVERSE — Your books, notes, and AI companion",
  description: "A personal academic PDF bookshelf, reading room, and study workspace.",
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

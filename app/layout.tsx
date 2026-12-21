import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Financial Data Analyst",
  description: "Explore CSV and PDF data locally or with Claude.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans">{children}</body>
    </html>
  );
}

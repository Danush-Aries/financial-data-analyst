import type { Metadata } from "next";
import "./globals.css";


export const metadata: Metadata = {
  title: "Financial Data Analyst",
  description: "AI-powered financial data analysis with Claude",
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

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LitAgent",
  description: "A local-first academic writing agent.",
};

type RootLayoutProps = {
  children: React.ReactNode;
};

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="zh-CN">
      <body className="bg-background text-foreground antialiased">{children}</body>
    </html>
  );
}

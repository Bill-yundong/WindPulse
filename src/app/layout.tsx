import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WindPulse - 风力发电机组气动弹性分析系统",
  description: "基于 Next.js 打造，通过气动弹性分析提升风力发电机组发电效率的工程分析系统",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased bg-gray-950 min-h-screen font-sans">
        {children}
      </body>
    </html>
  );
}

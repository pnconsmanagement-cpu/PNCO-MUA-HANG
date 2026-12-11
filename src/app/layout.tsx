import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Chữ chính: Inter (hỗ trợ tiếng Việt đầy đủ); số / mã: JetBrains Mono
const fontChu = Inter({ subsets: ["latin", "vietnamese"], variable: "--font-chu", display: "swap" });
const fontSo = JetBrains_Mono({ subsets: ["latin", "vietnamese"], variable: "--font-so", display: "swap" });

export const metadata: Metadata = {
  title: "PNCONs – Quản lý mua bán & kho",
  description: "Đơn mua / bán, phiếu nhập xuất, tồn kho, chi tiêu công trình",
  icons: { icon: [{ url: "/icon.png", type: "image/png", sizes: "48x48" }], apple: "/apple-icon.png" },
  appleWebApp: { capable: true, title: "PNCONs", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0f1b2d",
  // cho phép dùng env(safe-area-inset-*) trên iPhone có tai thỏ / thanh home
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${fontChu.variable} ${fontSo.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}

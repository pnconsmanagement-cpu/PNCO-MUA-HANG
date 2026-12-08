import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PNCONs – Quản lý mua bán & kho",
  description: "Đơn mua / bán, phiếu nhập xuất, tồn kho, chi tiêu công trình",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: { capable: true, title: "PNCONs", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0b1a33",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}

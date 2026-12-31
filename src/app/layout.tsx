import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { MobileHeader } from "@/components/layout/MobileHeader";
import { BottomNav } from "@/components/layout/BottomNav";
import { AuthSyncProvider } from "@/components/auth/AuthSyncProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PaySmart 智慧刷卡決策 - 最佳支付推薦",
  description: "根據您的定位，即時推薦最划算的信用卡與支付組合",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "PaySmart",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: "/favicon.ico",
    apple: "/favicon.ico",
  },
};

export const viewport: Viewport = {
  themeColor: "#2563eb",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-TW" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground pb-16 md:pb-0">
        <AuthSyncProvider />
        <MobileHeader />
        <main className="flex-1 overflow-y-auto">
          {children}
          <footer className="max-w-6xl mx-auto px-4 py-5 border-t border-border/50 text-center text-[11px] text-muted-foreground space-y-1">
            <p className="font-semibold text-foreground/80">
              謹慎理財 信用至上 ・ 網站內已依法規配置「謹慎理財 信用至上」警語，且不提供任何私下退佣返利
            </p>
            <p>
              PaySmart v0.1.0 ・ 聯絡合作：
              <a href="mailto:zuzusun.jp@gmail.com" className="text-primary hover:underline">
                zuzusun.jp@gmail.com
              </a>
            </p>
          </footer>
        </main>
        <BottomNav />
      </body>
    </html>
  );
}

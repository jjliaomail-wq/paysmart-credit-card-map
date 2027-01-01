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
          <footer className="max-w-6xl mx-auto px-4 py-6 border-t border-border/50 text-center text-[11px] text-muted-foreground space-y-2">
            <div className="max-w-2xl mx-auto rounded-xl bg-muted/40 border border-border/50 px-3.5 py-2.5 text-left space-y-1 leading-relaxed">
              <p className="font-bold text-foreground/85 text-center">
                合作與贊助商說明
              </p>
              <p>
                • 本站部分信用卡申辦、行動支付開通或店家兌換優惠可能包含合作夥伴／聯盟行銷推廣連結（均會明確標示推薦標籤）；當您透過推廣連結申辦時，本站可能獲得合理推廣分潤，用於維持免費系統運作與社群積分回饋。
              </p>
              <p>
                • 所有刷卡回饋試算與店家支付方式仍以實測數據與消費回饋率為優先排序，不因贊助關係扭曲客觀結果。
              </p>
            </div>
            <p className="font-semibold text-foreground/80">
              謹慎理財 信用至上 ・ 網站內已依法規配置「謹慎理財 信用至上」警語，且不提供任何私下退佣返利
            </p>
            <p>
              PaySmart v0.1.0 ・ 合作與贊助商洽詢：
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

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cloud, LogIn, Search, MapPin, CreditCard, User, Award } from "lucide-react";
import { useCardStore } from "@/store/useCardStore";

export function MobileHeader() {
  const pathname = usePathname();
  const authUser = useCardStore((s) => s.authUser);
  const syncStatus = useCardStore((s) => s.syncStatus);
  const userPoints = useCardStore((s) => s.userPoints);

  const navItems = [
    { href: "/", label: "探索", icon: Search },
    { href: "/location", label: "附近地圖", icon: MapPin },
    { href: "/dashboard", label: "我的錢包", icon: CreditCard },
    { href: "/profile", label: "個人設定", icon: User },
  ];

  return (
    <header className="sticky top-0 z-50 w-full h-14 bg-background/85 backdrop-blur-xl border-b border-border shadow-sm">
      <div className="max-w-6xl mx-auto h-full flex items-center justify-between px-4 gap-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-extrabold text-lg text-primary tracking-tight hover:opacity-85 transition-opacity">
            PaySmart
          </Link>

          {/* 電腦版頂部導覽列 */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {authUser ? (
            <>
              <Link
                href="/profile#points"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold hover:bg-amber-500/25 transition-colors"
                title="查看貢獻積分與兌換"
              >
                <Award className="w-3.5 h-3.5" />
                <span>{userPoints} 積分</span>
              </Link>
              <Link
                href="/profile"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold hover:bg-emerald-500/15 transition-colors"
                title={authUser.email || "已登入雲端同步"}
              >
                <Cloud className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{syncStatus === "syncing" ? "同步中" : "已同步"}</span>
              </Link>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-border bg-card text-muted-foreground hover:text-foreground text-[11px] font-medium transition-colors"
            >
              <LogIn className="w-3 h-3" />
              <span>登入</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

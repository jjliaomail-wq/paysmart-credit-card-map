"use client";

import Link from "next/link";
import { Cloud, LogIn } from "lucide-react";
import { useCardStore } from "@/store/useCardStore";

export function MobileHeader() {
  const authUser = useCardStore((s) => s.authUser);
  const syncStatus = useCardStore((s) => s.syncStatus);

  return (
    <header className="sticky top-0 z-50 w-full h-14 bg-background/80 backdrop-blur-xl border-b border-border flex items-center px-4 shadow-sm">
      <div className="flex-1">
        {/* Placeholder for left action (e.g. Back button) */}
      </div>
      <div className="flex-1 text-center font-bold text-lg text-primary tracking-tight">
        PaySmart
      </div>
      <div className="flex-1 flex justify-end">
        {authUser ? (
          <Link
            href="/profile"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold hover:bg-emerald-500/15 transition-colors"
            title={authUser.email || "已登入雲端同步"}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>{syncStatus === "syncing" ? "同步中" : "已同步"}</span>
          </Link>
        ) : (
          <Link
            href="/login"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border bg-card text-muted-foreground hover:text-foreground text-[11px] font-medium transition-colors"
          >
            <LogIn className="w-3 h-3" />
            <span>登入</span>
          </Link>
        )}
      </div>
    </header>
  );
}

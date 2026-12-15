"use client";

import { useState } from "react";
import { ThumbsUp, ThumbsDown, AlertCircle, Banknote, Sparkles, Clock, Star } from "lucide-react";
import { useCardStore } from "@/store/useCardStore";
import {
  makePaymentFeedbackKey,
  isFeedbackStale,
  getMonthKey,
  StoreCashAlert,
} from "@/lib/supabase/sync";

export const STORE_REVIEW_TAGS = [
  "收銀友善好刷",
  "只收現金",
  "部分行動支付不收",
  "網路訊號較弱",
  "資訊需更新",
];

/** 店家本身評價（放在店名後面，不使用「讚」，改用星等與簡短評語標籤） */
export function StoreRatingBadge({
  storeId,
  storeName,
}: {
  storeId: string;
  storeName: string;
}) {
  const { feedbackMap, setStoreFeedback, clearStoreFeedback, showFeedbackUI } = useCardStore();
  const [open, setOpen] = useState(false);

  if (!showFeedbackUI) return null;

  const storeKey = `store_review::${storeId}`;
  const myReview = feedbackMap[storeKey];
  const currentStars = myReview?.detail ? Number(myReview.detail) || 0 : 0;

  return (
    <div className="inline-flex flex-col items-start" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-colors ${
          myReview
            ? "bg-amber-500/15 border-amber-400/60 text-amber-800 dark:text-amber-200"
            : "bg-muted/70 border-border text-muted-foreground hover:text-foreground"
        }`}
        title="評價此店家結帳體驗"
      >
        <Star className={`w-3 h-3 ${currentStars > 0 ? "fill-amber-400 text-amber-500" : ""}`} />
        {currentStars > 0 ? (
          <span>
            {currentStars}.0{myReview?.reason ? ` · ${myReview.reason}` : ""}
          </span>
        ) : (
          <span>店家評價</span>
        )}
      </button>

      {open && (
        <div className="mt-1.5 p-2.5 rounded-xl bg-card border border-border shadow-md w-60 space-y-2 z-20">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-foreground">評價「{storeName}」</span>
            <div className="flex items-center gap-2">
              {myReview && (
                <button
                  type="button"
                  onClick={() => {
                    clearStoreFeedback(storeKey);
                    setOpen(false);
                  }}
                  className="text-[10px] text-muted-foreground underline hover:text-foreground"
                >
                  清除
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-[10px] text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => {
                  setStoreFeedback(
                    storeKey,
                    star >= 3 ? "up" : "down",
                    myReview?.reason,
                    String(star),
                    storeName
                  );
                }}
                className="p-0.5 hover:scale-110 transition-transform"
                aria-label={`${star} 顆星`}
              >
                <Star
                  className={`w-5 h-5 ${
                    star <= currentStars
                      ? "fill-amber-400 text-amber-500"
                      : "text-muted-foreground/40"
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1">
            {STORE_REVIEW_TAGS.map((tag) => {
              const selected = myReview?.reason === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    const stars = currentStars || (tag === "收銀友善好刷" ? 5 : 2);
                    setStoreFeedback(
                      storeKey,
                      tag === "收銀友善好刷" ? "up" : "down",
                      tag,
                      String(stars),
                      storeName
                    );
                    setOpen(false);
                  }}
                  className={`px-2 py-0.5 rounded-full text-[10px] border transition-colors ${
                    selected
                      ? "bg-primary text-primary-foreground border-primary font-bold"
                      : "bg-muted/50 border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/** 高比例不可刷卡門檻（>= 50% 或本地已回報） */
export function isHighCashOnlyRatio(cashAlert?: StoreCashAlert, hasLocalCashReport?: boolean): boolean {
  if (cashAlert && cashAlert.cashOnlyReports > 0) {
    return cashAlert.ratioPercent >= 50;
  }
  return Boolean(hasLocalCashReport);
}

export function CashFirstRankingCard({
  cashAlert,
  compact = false,
}: {
  cashAlert?: StoreCashAlert;
  compact?: boolean;
}) {
  const pct = cashAlert?.ratioPercent ?? 100;
  const count = cashAlert?.cashOnlyReports ?? 1;

  if (compact) {
    return (
      <div className="flex-shrink-0 snap-start flex flex-col justify-between rounded-lg px-2.5 py-2 border-2 border-amber-500/80 bg-amber-500/15 min-w-[240px] max-w-[290px]">
        <div className="flex items-center gap-2.5">
          <div className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold bg-amber-500 text-white">
            1
          </div>
          <div className="w-11 h-7 rounded-md bg-amber-500/20 border border-amber-500/40 flex items-center justify-center flex-shrink-0">
            <Banknote className="w-5 h-5 text-amber-700 dark:text-amber-300" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1 mb-0.5">
              <span className="text-[11px] font-extrabold text-amber-900 dark:text-amber-200 truncate">
                現金支付
              </span>
              <span className="text-[10px] font-bold px-1.5 rounded-full bg-amber-500 text-white flex-shrink-0">
                優先推薦
              </span>
            </div>
            <p className="text-[10px] text-amber-800 dark:text-amber-300 leading-tight">
              {pct}% 回報不可用信用卡（{count} 票）
            </p>
          </div>
        </div>
        <p className="mt-1.5 pt-1.5 border-t border-amber-500/30 text-[10px] text-amber-900/90 dark:text-amber-200/90 leading-snug">
          已自動將「現金」排為第一順位，現場請備妥現金。
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-start p-4 border-2 border-amber-500/80 rounded-2xl bg-amber-500/15 shadow-sm gap-4">
      <div className="w-16 h-10 rounded-md bg-amber-500/20 border border-amber-500/40 flex items-center justify-center flex-shrink-0">
        <Banknote className="w-6 h-6 text-amber-700 dark:text-amber-300" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-start gap-2">
          <div className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white">
              #1 現金優先
            </span>
            <h4 className="font-bold text-sm text-amber-950 dark:text-amber-100">現金支付</h4>
          </div>
          <span className="inline-block px-2 py-0.5 text-xs font-bold rounded-full bg-amber-500 text-white flex-shrink-0">
            {pct}% 回報不能刷卡
          </span>
        </div>
        <p className="text-xs text-amber-900 dark:text-amber-200 mt-1.5 leading-relaxed">
          高比例社群回報（{count} 票）此店家不可使用信用卡，已自動將「現金支付」排在第一位。
        </p>
      </div>
    </div>
  );
}

export const PAYMENT_UPVOTE_REASONS = [
  { id: "card_usable", icon: "✅", label: "實測可刷卡 / 此支付可用", desc: "現場順利刷過，平衡不可用回報" },
  { id: "reward_accurate", icon: "🎯", label: "回饋準確 / 有入帳", desc: "實際回饋趴數與顯示相符" },
  { id: "plan_verified", icon: "⚡", label: "方案條件符合", desc: "切換方案後確實享高回饋" },
];

export const PAYMENT_DOWNVOTE_REASONS = [
  { id: "card_unusable", icon: "⛔", label: "此卡 / 支付不可用", desc: "這張卡或支付在此店被拒（將移至排序最後）" },
  { id: "cash_only", icon: "💵", label: "整店僅收現金 / 不能刷卡", desc: "全店都不收信用卡（將把現金排第 1）" },
  { id: "no_reward", icon: "🚫", label: "沒有回饋", desc: "該筆消費未被計入回饋" },
  { id: "wrong_rate", icon: "📉", label: "回饋比例有誤", desc: "實際趴數或加碼與顯示不同" },
  { id: "system_error", icon: "🛠️", label: "系統 / 方案有誤", desc: "分類、方案或排除規則錯誤" },
];

/** 判斷「單一這張卡/支付方式」是否被高比例回報不可用（>= 50% 或本地已回報） */
export function isPaymentOptionUnusable(params: {
  storeId: string;
  cardId: string;
  paymentMethod: string;
  cloudStats?: { upCount: number; downCount: number; totalCount: number; reasons: Record<string, number> };
  localFeedback?: { type: "up" | "down"; reason?: string };
}): boolean {
  const { cloudStats, localFeedback } = params;
  if (cloudStats && cloudStats.totalCount > 0) {
    const unusableCount = Object.entries(cloudStats.reasons).reduce((sum, [reason, cnt]) => {
      if (reason.includes("此卡 / 支付不可用") || reason.includes("不可用")) {
        return sum + cnt;
      }
      return sum;
    }, 0);
    if (unusableCount > 0 && unusableCount / cloudStats.totalCount >= 0.5) {
      return true;
    }
  }
  if (
    localFeedback?.type === "down" &&
    localFeedback.reason &&
    localFeedback.reason.includes("此卡 / 支付不可用")
  ) {
    return true;
  }
  return false;
}

export function StoreCashAlertBanner({
  storeId,
  cashAlert,
  hasLocalCashReport,
}: {
  storeId: string;
  cashAlert?: StoreCashAlert;
  hasLocalCashReport?: boolean;
}) {
  if (!cashAlert && !hasLocalCashReport) return null;

  const count = cashAlert?.cashOnlyReports ?? 1;
  const pct = cashAlert?.ratioPercent ?? 100;

  return (
    <div
      key={`cash-alert-${storeId}`}
      className="mx-3 mt-2 mb-1 p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200"
      onClick={(e) => e.stopPropagation()}
    >
      <Banknote className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
      <div className="leading-snug">
        <span className="font-bold">社群提醒：此店家可能僅收現金 / 不可刷卡</span>
        <span className="ml-1.5 text-[11px] font-semibold bg-amber-500/20 px-1.5 py-0.5 rounded-full">
          {pct}% 回報（{count} 票）
        </span>
        <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 mt-0.5">
          建議結帳前先確認或備妥現金支付，避免刷卡失敗。
        </p>
      </div>
    </div>
  );
}

interface PaymentVoteControlsProps {
  storeId: string;
  storeName: string;
  cardId: string;
  cardName: string;
  paymentMethod: string;
  paymentLabel: string;
  compact?: boolean;
}

export function PaymentVoteControls({
  storeId,
  storeName,
  cardId,
  cardName,
  paymentMethod,
  paymentLabel,
  compact = false,
}: PaymentVoteControlsProps) {
  const {
    feedbackMap,
    setStoreFeedback,
    clearStoreFeedback,
    cloudFeedbackByTarget,
    cardUpdatedAtMap,
    showFeedbackUI,
  } = useCardStore();

  const [openPanel, setOpenPanel] = useState<"up" | "down" | null>(null);
  const [currentMonthKey] = useState(() => getMonthKey(Date.now()));

  if (!showFeedbackUI) return null;

  const targetKey = makePaymentFeedbackKey(storeId, cardId, paymentMethod);
  const myFeedback = feedbackMap[targetKey];
  const cloudStats = cloudFeedbackByTarget[targetKey];
  const cardUpdateInfo = cardUpdatedAtMap[cardId];

  // 合併雲端與本地評價統計
  const cloudTotal = cloudStats?.totalCount ?? 0;
  const upCount = cloudStats
    ? cloudStats.upCount
    : myFeedback?.type === "up"
      ? 1
      : 0;
  const downCount = cloudStats
    ? cloudStats.downCount
    : myFeedback?.type === "down"
      ? 1
      : 0;
  const totalVotes = cloudTotal > 0 ? cloudTotal : upCount + downCount;
  const upPct = totalVotes > 0 ? Math.round((upCount / totalVotes) * 100) : 0;
  const downPct = totalVotes > 0 ? Math.round((downCount / totalVotes) * 100) : 0;

  // 找出最高票的讚原因與反讚原因與比例
  const upReasonsMap: Record<string, number> = { ...(cloudStats?.upReasons || {}) };
  if (cloudTotal === 0 && myFeedback?.type === "up" && myFeedback.reason) {
    upReasonsMap[myFeedback.reason] = 1;
  }
  const topUpReasonEntry = Object.entries(upReasonsMap).sort((a, b) => b[1] - a[1])[0];
  const topUpReasonPct =
    topUpReasonEntry && upCount > 0
      ? Math.round((topUpReasonEntry[1] / Math.max(1, upCount)) * 100)
      : 0;

  const reasonsMap: Record<string, number> = { ...(cloudStats?.reasons || {}) };
  if (cloudTotal === 0 && myFeedback?.type === "down" && myFeedback.reason) {
    reasonsMap[myFeedback.reason] = 1;
  }
  const topReasonEntry = Object.entries(reasonsMap).sort((a, b) => b[1] - a[1])[0];
  const topReasonPct =
    topReasonEntry && downCount > 0
      ? Math.round((topReasonEntry[1] / Math.max(1, downCount)) * 100)
      : 0;

  // 判斷是否為「舊評價」（跨月或早於卡片/AI最新更新時間）
  const latestFeedbackTs = Math.max(cloudStats?.latestCreatedAt ?? 0, myFeedback?.createdAt ?? 0);
  const stale = latestFeedbackTs > 0 && isFeedbackStale(latestFeedbackTs, cardUpdateInfo?.updatedAt);
  const updatedThisMonth =
    cardUpdateInfo && getMonthKey(cardUpdateInfo.updatedAt) === currentMonthKey;

  const targetDisplayName = `${storeName} · ${cardName} (${paymentLabel})`;

  return (
    <div className="mt-1.5 pt-1.5 border-t border-border/40 space-y-1.5" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between gap-1.5 flex-wrap">
        {/* 投票統計（若舊評價則淡化顏色） */}
        <div className={`flex items-center gap-1.5 flex-wrap text-[10px] ${stale ? "opacity-50" : ""}`}>
          {totalVotes > 0 ? (
            <span className="text-muted-foreground font-medium">
              👍 {upPct}% · 👎 {downPct}% ({totalVotes}票)
            </span>
          ) : (
            <span className="text-muted-foreground/70">尚無評價</span>
          )}
        </div>

        {/* 讚 / 倒讚回報按鈕 */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === "up" ? null : "up"))}
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium flex items-center gap-0.5 transition-all hover:bg-muted ${
              myFeedback?.type === "up" || openPanel === "up"
                ? "text-emerald-700 bg-emerald-500/15 ring-1 ring-emerald-500/40 font-bold"
                : "text-muted-foreground bg-background/60 border border-border/60"
            }`}
            title="此支付方式實測可用 / 回饋準確（讚）"
          >
            <ThumbsUp className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} />
            <span>讚</span>
          </button>
          <button
            type="button"
            onClick={() => setOpenPanel((prev) => (prev === "down" ? null : "down"))}
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium flex items-center gap-0.5 transition-all hover:bg-muted ${
              myFeedback?.type === "down" || openPanel === "down"
                ? "text-destructive bg-destructive/15 ring-1 ring-destructive/40 font-bold"
                : "text-muted-foreground bg-background/60 border border-border/60"
            }`}
            title="此支付方式有誤或不能刷（倒讚回報）"
          >
            <ThumbsDown className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} />
            <span>回報</span>
          </button>
        </div>
      </div>

      {/* 讚原因與票數比例（若舊評價則淡化） */}
      {topUpReasonEntry && (
        <div
          className={`text-[10px] px-2 py-1 rounded-md border flex items-center gap-1 transition-opacity ${
            stale
              ? "opacity-45 bg-muted/40 border-border text-muted-foreground"
              : "bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-medium"
          }`}
        >
          <ThumbsUp className="w-3 h-3 flex-shrink-0" />
          <span className="truncate">
            {topUpReasonEntry[0]} {topUpReasonPct}% ({topUpReasonEntry[1]}/{upCount}票)
          </span>
        </div>
      )}

      {/* 反讚原因與票數比例（若舊評價則淡化） */}
      {topReasonEntry && (
        <div
          className={`text-[10px] px-2 py-1 rounded-md border flex items-center gap-1 transition-opacity ${
            stale
              ? "opacity-45 bg-muted/40 border-border text-muted-foreground"
              : "bg-destructive/10 border-destructive/20 text-destructive font-medium"
          }`}
        >
          <AlertCircle className="w-3 h-3 flex-shrink-0" />
          <span className="truncate">
            {topReasonEntry[0]} {topReasonPct}% ({topReasonEntry[1]}/{downCount}票)
          </span>
        </div>
      )}

      {/* AI / 本月回饋更新提醒（舊評價淡化說明） */}
      {stale && (
        <div className="text-[10px] px-2 py-1 rounded-md bg-indigo-500/10 border border-indigo-500/25 text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
          {updatedThisMonth && cardUpdateInfo?.source === "ai" ? (
            <Sparkles className="w-3 h-3 flex-shrink-0" />
          ) : (
            <Clock className="w-3 h-3 flex-shrink-0" />
          )}
          <span className="leading-tight">
            {cardUpdateInfo?.source === "ai"
              ? "AI 已更新本月最新回饋，舊評價已淡化僅供參考"
              : "回饋已於本月更新或跨月，舊評價已淡化，歡迎重新評價"}
          </span>
        </div>
      )}

      {/* 按讚原因選擇器（平衡反讚） */}
      {openPanel === "up" && (
        <div className="p-2 rounded-lg bg-emerald-500/5 border border-emerald-500/25 space-y-1.5 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">選擇實測可用原因：</span>
            <div className="flex items-center gap-1.5">
              {myFeedback && (
                <button
                  type="button"
                  onClick={() => {
                    clearStoreFeedback(targetKey);
                    setOpenPanel(null);
                  }}
                  className="text-[10px] text-muted-foreground underline hover:text-foreground"
                >
                  清除
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpenPanel(null)}
                className="text-[10px] text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-1">
            {PAYMENT_UPVOTE_REASONS.map((r) => {
              const selected = myFeedback?.type === "up" && myFeedback?.reason === r.label;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setStoreFeedback(targetKey, "up", r.label, undefined, targetDisplayName);
                    setOpenPanel(null);
                  }}
                  className={`text-left px-2 py-1.5 rounded-md border text-[10px] transition-all flex items-center gap-1.5 ${
                    selected
                      ? "bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-200 font-bold"
                      : "bg-background hover:bg-muted border-border text-foreground"
                  }`}
                >
                  <span>{r.icon}</span>
                  <span className="font-semibold truncate">{r.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 倒讚原因選擇器 */}
      {openPanel === "down" && (
        <div className="p-2 rounded-lg bg-destructive/5 border border-destructive/20 space-y-1.5 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-destructive">選擇此支付問題：</span>
            <div className="flex items-center gap-1.5">
              {myFeedback && (
                <button
                  type="button"
                  onClick={() => {
                    clearStoreFeedback(targetKey);
                    setOpenPanel(null);
                  }}
                  className="text-[10px] text-muted-foreground underline hover:text-foreground"
                >
                  清除
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpenPanel(null)}
                className="text-[10px] text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-1">
            {PAYMENT_DOWNVOTE_REASONS.map((r) => {
              const selected = myFeedback?.type === "down" && myFeedback?.reason === r.label;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setStoreFeedback(targetKey, "down", r.label, undefined, targetDisplayName);
                    setOpenPanel(null);
                  }}
                  className={`text-left px-2 py-1.5 rounded-md border text-[10px] transition-all flex items-center gap-1.5 ${
                    selected
                      ? "bg-destructive/15 border-destructive text-destructive font-bold"
                      : "bg-background hover:bg-muted border-border text-foreground"
                  }`}
                >
                  <span>{r.icon}</span>
                  <span className="font-semibold truncate">{r.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}


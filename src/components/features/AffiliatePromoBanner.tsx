"use client";

import React from "react";
import { PromotedCardRecommendation } from "@/utils/cardUtils";
import { CardAvatar } from "@/components/ui/CardAvatar";
import { Sparkles, ExternalLink, Flame, ShieldAlert, ArrowUpRight } from "lucide-react";

interface AffiliatePromoBannerProps {
  recommendation: PromotedCardRecommendation | null;
  className?: string;
}

export function AffiliatePromoBanner({
  recommendation,
  className = "",
}: AffiliatePromoBannerProps) {
  if (!recommendation) return null;

  const { card, bestReward, extraRewardAmount, rateDiff, strategyMode } = recommendation;
  const isMaxRateMode = strategyMode === "max_rate";

  return (
    <div
      className={`mt-3 p-3.5 rounded-2xl bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-primary/10 border border-amber-500/30 dark:border-amber-500/25 shadow-xs transition-all space-y-2.5 ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* 頂部標籤與亮點 */}
      <div className="flex items-center justify-between flex-wrap gap-1.5">
        <div className="flex items-center gap-1.5">
          {isMaxRateMode ? (
            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/30 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 fill-orange-500 text-orange-500" />
              推薦更強神卡
            </span>
          ) : (
            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              回饋升級情報
            </span>
          )}
          {bestReward.requiredPlan && (
            <span className="text-[10px] text-muted-foreground bg-background/80 px-1.5 py-0.5 rounded border border-border">
              {bestReward.requiredPlan}方案
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <span className="text-xs font-bold text-orange-600 dark:text-orange-400">
            {isMaxRateMode ? `高出 +${rateDiff}%` : `多賺 +$${extraRewardAmount}`}
          </span>
        </div>
      </div>

      {/* 卡片資訊與精算對比 */}
      <div className="flex items-center gap-3">
        <div className="w-12 h-8 rounded-lg bg-muted overflow-hidden flex-shrink-0 shadow-xs border border-border/60">
          <CardAvatar bank={card.bank} name={card.name} imageUrl={card.imageUrl} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <h4 className="font-bold text-xs text-foreground truncate">
              {card.bank} {card.name}
            </h4>
            <span className="text-xs font-extrabold text-orange-600 dark:text-orange-400 flex-shrink-0">
              享 {bestReward.totalRate.toFixed(1)}%
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
            {isMaxRateMode ? (
              <span>
                改申辦此卡享 <strong className="text-foreground">{bestReward.totalRate.toFixed(1)}%</strong>
                ，比你目前持卡最高多出 <strong className="text-orange-600 dark:text-orange-400">+{rateDiff}%</strong>！
              </span>
            ) : (
              <span>
                改刷此卡此筆享 <strong className="text-foreground">{bestReward.totalRate.toFixed(1)}%</strong>
                ，比手頭卡片多賺 <strong className="text-orange-600 dark:text-orange-400">NT$ {extraRewardAmount}</strong>
              </span>
            )}
          </p>
        </div>
      </div>

      {/* 推廣亮點 */}
      {card.promoHighlight && (
        <div className="p-2 rounded-xl bg-background/70 border border-border/70 text-[11px] text-muted-foreground leading-snug">
          ✨ <span className="font-medium text-foreground">{card.promoHighlight}</span>
        </div>
      )}

      {/* 辦卡按鈕與法規警語 */}
      <div className="flex items-center justify-between pt-1 flex-wrap gap-2">
        <a
          href={card.affiliateUrl || card.officialUrl || "#"}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:w-auto flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-bold text-xs shadow-xs transition-all active:scale-[0.98]"
        >
          <span>了解詳情 / 立即申辦</span>
          <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
        </a>
      </div>

      {/* 法規警語 */}
      <p className="text-[9px] text-muted-foreground/75 text-center leading-tight pt-0.5">
        謹慎理財 信用至上｜實際回饋與活動資格依各銀行官網公告為準
      </p>
    </div>
  );
}


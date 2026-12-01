"use client";

import React, { useState } from "react";
import { useCardStore, CustomCard } from "@/store/useCardStore";
import { CreditCard, PlanInfo } from "@/data/mockData";
import {
  Check,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Zap,
  SlidersHorizontal,
  CheckCircle2,
  Info
} from "lucide-react";

interface CardPlanComparisonProps {
  card: CreditCard | CustomCard;
  compact?: boolean;
}

export function CardPlanComparison({ card, compact = false }: CardPlanComparisonProps) {
  const { updateCardPlan, updateCardAccountLevel, customCards } = useCardStore();
  const [isExpanded, setIsExpanded] = useState(!compact);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const currentCustom = customCards[card.id];
  const isTaishin = card.id === "c2" || card.bank.includes("台新");
  const isCathay = card.id === "c1" || card.bank.includes("國泰");
  const accountLevel = currentCustom?.accountLevel ?? (card as CustomCard).accountLevel ?? "level2";
  const selectedPlan = currentCustom?.selectedPlan ?? (card as CustomCard).selectedPlan;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const handleSelectPlan = (plan: string) => {
    updateCardPlan(card.id, plan);
    showToast(`已切換為「${plan}」方案！`);
  };

  const handleToggleLevel = (level: "level1" | "level2") => {
    updateCardAccountLevel(card.id, level);
    showToast(
      level === "level2"
        ? "已啟用 Level 2（自動扣繳：最高 3.8% ~ 10%）"
        : "已切換為 Level 1（未設定扣繳：指定通路最高 1.3%）"
    );
  };

  if (!card.plans || card.plans.length === 0) return null;

  return (
    <div className="bg-card/70 border border-primary/25 rounded-2xl p-4 shadow-xs transition-all space-y-3">
      {/* Toast 提示 */}
      {toastMsg && (
        <div className="p-2.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 rounded-xl flex items-center gap-2 text-xs font-bold animate-in fade-in duration-150">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 標題與當前方案 */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
            <Zap className="w-5 h-5 fill-primary/20" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-extrabold text-base text-foreground">
                {isTaishin ? "台新 Richart 卡「7+1 大方案」" : isCathay ? "國泰世華 CUBE 權益方案" : "權益方案選項"}
              </h3>
              {selectedPlan ? (
                <span className="text-xs bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold px-2 py-0.5 rounded-full flex items-center gap-1 border border-emerald-500/30">
                  <Check className="w-3 h-3 stroke-[3]" />
                  已選用：{selectedPlan}
                </span>
              ) : (
                <span className="text-xs bg-amber-500/15 text-amber-700 dark:text-amber-400 font-bold px-2 py-0.5 rounded-full flex items-center gap-1 border border-amber-500/30 animate-pulse">
                  ⚠️ 請點選下方方案啟用
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isTaishin && "每日可切換方案，搭配台新帳戶自動扣繳享 Level 2 最高 3.8% ~ 10% 回饋"}
              {isCathay && "每日可透過 App 切換，指定方案享小樹點回饋無上限（大額消費推薦）"}
              {!isTaishin && !isCathay && "點選切換今日生效方案，推薦清單將依照所選方案精算"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {card.officialUrl && (
            <a
              href={card.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-primary font-bold hover:underline flex items-center gap-1 bg-primary/10 px-3 py-1.5 rounded-xl border border-primary/20"
              title="前往銀行官網查看方案細則"
            >
              <span>官網方案介紹</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 font-medium py-1.5 px-2.5 rounded-xl border border-border hover:bg-muted"
          >
            {isExpanded ? (
              <><span>收合細則</span><ChevronUp className="w-3.5 h-3.5" /></>
            ) : (
              <><span>展開細則與通路</span><ChevronDown className="w-3.5 h-3.5" /></>
            )}
          </button>
        </div>
      </div>

      {/* 台新專屬：Level 1 vs Level 2 自動扣繳切換列 */}
      {isTaishin && (
        <div className="p-3.5 bg-gradient-to-r from-amber-500/10 via-primary/5 to-emerald-500/10 border border-primary/20 rounded-2xl space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-primary" />
              <div>
                <span className="text-xs font-bold text-foreground">台新帳戶自動扣繳狀態</span>
                <span className="text-[10px] text-muted-foreground ml-1.5">（點選可即時切換等級）</span>
              </div>
            </div>
            <div className="flex items-center bg-background p-1 rounded-xl border border-border shadow-xs">
              <button
                type="button"
                onClick={() => handleToggleLevel("level2")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${accountLevel === "level2"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                {accountLevel === "level2" && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                Level 2 (自動扣繳·最高10%)
              </button>
              <button
                type="button"
                onClick={() => handleToggleLevel("level1")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${accountLevel === "level1"
                    ? "bg-amber-600 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                {accountLevel === "level1" && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                Level 1 (未扣繳·最高1.3%)
              </button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {accountLevel === "level2" ? (
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                ✓ 目前狀態為 Level 2：指定通路享有最高 3.3% ~ 10% 頂級回饋！
              </span>
            ) : (
              <span className="text-amber-700 dark:text-amber-400 font-semibold flex items-center gap-1">
                ⚠️ 目前狀態為 Level 1：未設定帳戶扣繳，指定通路回饋降至最高 1.3%。
              </span>
            )}
          </p>
        </div>
      )}

      {/* 方案選項按鈕區 */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-muted-foreground font-medium px-0.5">
          <span>點擊直接選擇方案：</span>
          <span className="text-[11px]">即時生效並精算回饋</span>
        </div>
        <div
          className={compact ? "flex gap-2 overflow-x-auto pb-1.5 pt-0.5" : "grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5"}
          style={compact ? { scrollbarWidth: "none", msOverflowStyle: "none" } : {}}
        >
          {card.plans.map((plan) => {
            const detail = card.planDetails?.find((d) => d.name === plan);
            const isSelected = selectedPlan === plan;
            const displayRate = isTaishin && accountLevel === "level1" && plan !== "假日刷"
              ? 1.3
              : detail?.maxRate;

            return (
              <button
                key={plan}
                type="button"
                onClick={() => handleSelectPlan(plan)}
                className={`flex items-center justify-between gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all border ${compact ? "flex-shrink-0 min-w-[110px]" : "w-full"
                  } ${isSelected
                    ? "bg-primary text-primary-foreground border-primary shadow-sm ring-2 ring-primary/40 scale-[1.02]"
                    : "bg-background border-border text-foreground hover:border-primary/50 hover:bg-muted/40"
                  }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  {detail?.icon && <span className="text-base">{detail.icon}</span>}
                  <span className="truncate">{plan}</span>
                </span>
                <span className="flex items-center gap-1 flex-shrink-0">
                  {displayRate !== undefined && (
                    <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${isSelected ? "bg-primary-foreground/20 text-white" : "text-primary bg-primary/10"
                      }`}>
                      {displayRate}%
                    </span>
                  )}
                  {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 完整方案回饋比較矩陣 (可展開) */}
      {isExpanded && (
        <div className="mt-3 pt-3 border-t border-border/60 animate-in fade-in duration-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              {isTaishin ? "7+1 方案通路與最高回饋比較" : isCathay ? "CUBE 卡各方案通路回饋比較" : "方案回饋清單"}
            </span>
            <span className="text-[11px] text-muted-foreground">點擊任一方案即可立即切換</span>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {card.plans.map((plan) => {
              const detail = card.planDetails?.find((d) => d.name === plan);
              const isSelected = selectedPlan === plan;
              const displayRate = isTaishin && accountLevel === "level1" && plan !== "假日刷"
                ? 1.3
                : detail?.maxRate;

              return (
                <div
                  key={plan}
                  onClick={() => handleSelectPlan(plan)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${isSelected
                      ? "bg-primary/10 border-primary ring-1 ring-primary/30 shadow-xs"
                      : "bg-background/80 border-border hover:bg-muted/40 hover:border-primary/40"
                    }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      {detail?.icon && <span className="text-base">{detail.icon}</span>}
                      <span className="font-bold text-xs text-foreground">{plan}</span>
                      {isSelected ? (
                        <span className="text-[10px] bg-primary text-primary-foreground font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5">
                          <Check className="w-3 h-3" /> 當前選定
                        </span>
                      ) : (
                        <span className="text-[10px] text-muted-foreground font-medium hover:text-primary">
                          點擊選用
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="font-extrabold text-sm text-primary">
                        {displayRate}%
                      </span>
                      <span className="text-[10px] text-muted-foreground ml-1">
                        {isCathay && plan !== "秋日遊" ? "無上限" : isTaishin ? "最高" : ""}
                      </span>
                    </div>
                  </div>

                  {/* 適用通路與情境 */}
                  <p className="text-[11px] text-muted-foreground leading-relaxed pl-6">
                    {detail?.scenarios || detail?.description || "指定消費通路加碼回饋"}
                  </p>

                  {/* 台新回饋詳細對照 */}
                  {isTaishin && detail && (
                    <div className="mt-1.5 pl-6 flex items-center gap-2 text-[10px]">
                      <span className="text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded font-medium">
                        Level 2 (自動扣繳): {detail.maxRate}%
                      </span>
                      <span className="text-amber-700 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded font-medium">
                        Level 1 (未扣繳): {plan === "假日刷" ? "2.0%" : "1.3%"}
                      </span>
                      <span className="text-muted-foreground ml-auto">加碼上限 1,000 點/期</span>
                    </div>
                  )}

                  {/* 國泰回饋詳細對照 */}
                  {isCathay && (
                    <div className="mt-1 pl-6 flex items-center justify-between text-[10px] text-muted-foreground">
                      <span>小樹點(信用卡) 即時折抵消費</span>
                      <span className="text-primary font-semibold">
                        {plan === "慶生月" ? "當月壽星指定名店" : plan === "固定回饋" ? "國內 1.2% / 海外 2.5%" : "每筆享無上限"}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}


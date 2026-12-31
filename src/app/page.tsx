"use client";

import Link from "next/link";
import { Search, MapPin, CreditCard, Navigation, Loader2, Info, Building2, ThumbsUp, AlertTriangle, ChevronRight, Calendar, Sparkles, Infinity as InfinityIcon, Calculator, Flame, CheckCircle2, Eye, Activity, Pencil } from "lucide-react";
import { useEffect, useRef, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useCardStore } from "@/store/useCardStore";
import { mockStores, mockCards, Store, mobilePayments } from "@/data/mockData";
import { getBestCardsForStore, getPromotedCardRecommendation, getMergedCards, EvaluatedReward, StrategyMode, PromotedCardRecommendation } from "@/utils/cardUtils";
import { getLocalizedStore } from "@/utils/storeLocalization";
import { CardAvatar } from "@/components/ui/CardAvatar";
import { AffiliatePromoBanner } from "@/components/features/AffiliatePromoBanner";
import { fetchNearbyStoresCached, shouldFetchForMovement, getStoreStalenessInfo, GPS_DEBOUNCE_MS } from "@/lib/placesCache";
import {
  PaymentVoteControls,
  StoreCashAlertBanner,
  CashFirstRankingCard,
  StoreRatingBadge,
  isHighCashOnlyRatio,
  isPaymentOptionUnusable,
} from "@/components/features/PaymentFeedbackWidget";
import { StoreCashAlert, makePaymentFeedbackKey } from "@/lib/supabase/sync";
import { getPaymentAppLink, launchPaymentApp } from "@/lib/paymentAppLinks";
import { StorePaymentEditModal } from "@/components/features/StorePaymentEditModal";

function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const COMMON_CATEGORIES = [
  {
    id: '超商',
    label: '🏪 超商',
    matchCategories: ['超商'],
    matchKeywords: ['7-eleven', '7-11', '全家', '萊爾富', 'ok', '超商'],
  },
  {
    id: '餐飲',
    label: '🍜 餐飲',
    matchCategories: ['餐飲', '速食'],
    matchKeywords: ['餐廳', '麥當勞', '肯德基', '火鍋', '燒肉', '拉麵', '速食'],
  },
  {
    id: '咖啡',
    label: '☕ 咖啡',
    matchCategories: ['咖啡'],
    matchKeywords: ['咖啡', '星巴克', '路易莎', 'cama', 'cafe'],
  },
];

function storeMatchesCategory(store: Store, categoryId: string): boolean {
  const preset = COMMON_CATEGORIES.find((c) => c.id === categoryId);
  if (preset) {
    const nameLower = store.name.toLowerCase();
    return (
      preset.matchCategories.includes(store.category) ||
      preset.matchKeywords.some((kw) => nameLower.includes(kw))
    );
  }
  return store.category === categoryId;
}

interface StoreRecommendation {
  store: Store;
  distance: number;
  bestCards: EvaluatedReward[];
}

// ── 推薦卡片 Carousel 組件（每張支付方式卡片皆可獨立評價）─────────────
function CardRecommendationItem({
  rec,
  displayCards,
  isNearest,
  label,
  cashAlert,
  hasLocalCashReport,
  hasCards,
  onPress,
  onEditPayment,
  strategyMode,
  promotedCard
}: {
  rec: StoreRecommendation;
  displayCards: EvaluatedReward[];
  isNearest: boolean;
  label: string;
  cashAlert?: StoreCashAlert;
  hasLocalCashReport?: boolean;
  hasCards: boolean;
  onPress: () => void;
  onEditPayment: () => void;
  strategyMode: StrategyMode;
  promotedCard?: PromotedCardRecommendation | null;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const cardWidth = el.scrollWidth / displayCards.length;
    const idx = Math.round(el.scrollLeft / cardWidth);
    setActiveIdx(Math.max(0, Math.min(idx, displayCards.length - 1)));
  };

  const scrollTo = (idx: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const cardWidth = el.scrollWidth / displayCards.length;
    el.scrollTo({ left: cardWidth * idx, behavior: 'smooth' });
  };

  const { feedbackMap, cloudFeedbackByTarget } = useCardStore();

  // 將被高比例回報「此卡 / 支付不可用」的選項自動排到最後面
  const sortedDisplayCards = useMemo(() => {
    const usable: EvaluatedReward[] = [];
    const unusable: EvaluatedReward[] = [];
    for (const item of displayCards) {
      const key = makePaymentFeedbackKey(rec.store.id, item.card.id, item.rewardInfo.paymentMethod);
      const isBad = isPaymentOptionUnusable({
        storeId: rec.store.id,
        cardId: item.card.id,
        paymentMethod: item.rewardInfo.paymentMethod,
        cloudStats: cloudFeedbackByTarget[key],
        localFeedback: feedbackMap[key],
      });
      if (isBad) unusable.push(item);
      else usable.push(item);
    }
    return [...usable, ...unusable];
  }, [displayCards, rec.store.id, cloudFeedbackByTarget, feedbackMap]);

  const cashFirst = isHighCashOnlyRatio(cashAlert, hasLocalCashReport);
  const topCard = sortedDisplayCards[0];
  const topBadgeText = cashFirst
    ? '💵 建議現金支付'
    : strategyMode === 'amount' && topCard
      ? `預估回饋 $${topCard.rewardInfo.estimatedReward}`
      : topCard ? `最高 ${topCard.rewardInfo.totalRate.toFixed(1)}%` : '';

  const staleness = getStoreStalenessInfo(rec.store.updatedAt);

  return (
    <div
      onClick={onPress}
      style={staleness.isStale ? { opacity: staleness.opacity } : undefined}
      className={`p-4 rounded-2xl border cursor-pointer transition-all hover:shadow-md active:scale-[0.98] ${isNearest ? 'border-primary/50 bg-primary/5' : 'border-border bg-card/50 mt-3'}`}
    >
      <div className="flex justify-between items-start mb-3">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p className={`text-xs font-bold px-2 py-0.5 rounded-sm ${isNearest ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
              {label}
            </p>
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              {rec.distance < 1 ? `${(rec.distance * 1000).toFixed(0)}m` : `${rec.distance.toFixed(1)}km`}
            </span>
            {staleness.isStale && (
              <span className="text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">
                🕒 {staleness.monthsOld} 個月前資料
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditPayment();
              }}
              className="group/name inline-flex items-center gap-1.5 text-left hover:text-primary transition-colors cursor-pointer"
              title="點擊修訂此店支付方式"
            >
              <h3 className="font-bold text-lg leading-tight underline decoration-dashed decoration-border underline-offset-4 group-hover/name:decoration-primary">
                {rec.store.name}
              </h3>
              <Pencil className="w-3.5 h-3.5 text-muted-foreground group-hover/name:text-primary flex-shrink-0" />
            </button>
            <StoreRatingBadge storeId={rec.store.id} storeName={rec.store.name} />
          </div>
        </div>
        {rec.store.floor && (
          <span className="text-xs bg-muted px-2 py-1 rounded-md flex items-center gap-1">
            <Building2 className="w-3 h-3" /> {rec.store.floor}F
          </span>
        )}
      </div>

      {hasCards ? (
        <div className="bg-background rounded-xl shadow-sm border border-border/50 overflow-hidden">
          {/* Header row */}
          <div className="flex items-center justify-between px-3 pt-2.5 pb-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              推薦支付組合
              {displayCards.length > 1 && (
                <span className="ml-1 text-[10px] text-muted-foreground/60">（左右滑動 · 可對各支付評價）</span>
              )}
            </span>
            <span className="inline-block px-2 py-0.5 bg-green-100 text-green-700 text-xs font-bold rounded-full">
              {topBadgeText}
            </span>
          </div>

          {/* 社群回報「僅收現金 / 不可刷卡」警示條（所有人可見） */}
          <StoreCashAlertBanner
            storeId={rec.store.id}
            cashAlert={cashAlert}
            hasLocalCashReport={hasLocalCashReport}
          />

          {/* Horizontal scroll carousel */}
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="flex gap-2 overflow-x-auto px-3 pb-2 pt-1 snap-x snap-mandatory scroll-smooth"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            onClick={e => e.stopPropagation()}
          >
            {/* 若高比例回報不可刷卡，將「現金支付」排在第一個位置 */}
            {cashFirst && <CashFirstRankingCard cashAlert={cashAlert} compact={true} />}

            {/* 若市場推廣卡回饋高於手頭持卡且未被回報不可用，優先顯示推薦申辦選項 */}
            {promotedCard && (() => {
              const pMethod = promotedCard.bestReward.paymentMethod || 'physical';
              const pLabel = mobilePayments.find(m => m.id === pMethod)?.name || '實體卡';
              const pKey = makePaymentFeedbackKey(rec.store.id, promotedCard.card.id, pMethod);
              const pUnusable = isPaymentOptionUnusable({
                storeId: rec.store.id,
                cardId: promotedCard.card.id,
                paymentMethod: pMethod,
                cloudStats: cloudFeedbackByTarget[pKey],
                localFeedback: feedbackMap[pKey],
              });
              if (pUnusable) return null;
              const applyUrl = promotedCard.card.affiliateUrl || promotedCard.card.officialUrl;
              return (
                <div
                  key={`promoted-${promotedCard.card.id}`}
                  className="flex-shrink-0 snap-start flex flex-col justify-between rounded-lg px-2.5 py-2 border-2 border-amber-400/80 bg-gradient-to-r from-amber-50/90 via-orange-50/80 to-amber-50/90 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-amber-950/40 min-w-[240px] max-w-[290px] shadow-xs hover:border-amber-500 transition-all group"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex-shrink-0 px-1.5 py-0.5 rounded-full flex items-center justify-center text-[10px] font-extrabold bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs">
                      #1 推薦神卡
                    </div>
                    <div className="w-11 h-7 rounded-md bg-muted overflow-hidden flex-shrink-0 border border-amber-300/60">
                      <CardAvatar bank={promotedCard.card.bank} name={promotedCard.card.name} imageUrl={promotedCard.card.imageUrl} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="text-[11px] font-bold text-foreground truncate">{promotedCard.card.name}</span>
                        <span className="text-[10px] font-extrabold px-1.5 rounded-full text-white bg-gradient-to-r from-orange-500 to-rose-500 flex-shrink-0">
                          {promotedCard.bestReward.totalRate.toFixed(1)}%
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[9px] font-bold text-amber-800 dark:text-amber-200 bg-amber-100/90 dark:bg-amber-900/60 px-1 py-0.2 rounded">
                          +{promotedCard.rateDiff}% 升級
                        </span>
                        {applyUrl && (
                          <a
                            href={applyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-[10px] text-primary underline font-bold hover:text-primary/80"
                          >
                            立即申辦 →
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                  <PaymentVoteControls
                    storeId={rec.store.id}
                    storeName={rec.store.name}
                    cardId={promotedCard.card.id}
                    cardName={promotedCard.card.name}
                    paymentMethod={pMethod}
                    paymentLabel={pLabel}
                    compact={true}
                  />
                </div>
              );
            })()}

            {sortedDisplayCards.map((card, cardIdx) => {
              const { planMatched, requiredPlan, totalRate, paymentMethod, isUncapped, estimatedReward, dateHint } = card.rewardInfo;
              const needsPlanSwitch = !planMatched && !!requiredPlan;
              const paymentLabel = mobilePayments.find(m => m.id === paymentMethod)?.name || '實體卡';
              const rankNumber = cashFirst ? cardIdx + 2 : cardIdx + 1;
              const optKey = makePaymentFeedbackKey(rec.store.id, card.card.id, paymentMethod);
              const isUnusable = isPaymentOptionUnusable({
                storeId: rec.store.id,
                cardId: card.card.id,
                paymentMethod,
                cloudStats: cloudFeedbackByTarget[optKey],
                localFeedback: feedbackMap[optKey],
              });
              return (
                <div
                  key={`${card.card.id}-${paymentMethod}-${cardIdx}`}
                  className={`flex-shrink-0 snap-start flex flex-col justify-between rounded-lg px-2.5 py-2 border min-w-[240px] max-w-[290px] ${isUnusable
                    ? 'bg-rose-500/10 border-rose-400/60 opacity-75 dark:bg-rose-950/30 dark:border-rose-700/60'
                    : needsPlanSwitch
                      ? 'bg-amber-50/60 border-amber-300/60 dark:bg-amber-950/30 dark:border-amber-700/40'
                      : 'bg-muted/40 border-border/40'
                    }`}
                >
                  <div className="flex items-center gap-2.5">
                    {/* Rank badge */}
                    <div className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold ${isUnusable
                      ? 'bg-rose-600 text-white'
                      : rankNumber === 1
                        ? 'bg-yellow-400 text-yellow-900'
                        : rankNumber === 2
                          ? 'bg-zinc-300 text-zinc-700'
                          : 'bg-amber-600/80 text-white'
                      }`}>
                      {isUnusable ? '✕' : rankNumber}
                    </div>
                    {/* Card image */}
                    <div className={`w-11 h-7 rounded-md bg-muted overflow-hidden flex-shrink-0 border border-border/60 ${isUnusable ? 'grayscale' : ''}`}>
                      <CardAvatar bank={card.card.bank} name={card.card.name} imageUrl={card.card.imageUrl} />
                    </div>
                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className={`text-[11px] font-bold truncate ${isUnusable ? 'line-through text-rose-700 dark:text-rose-300' : 'text-foreground'}`}>
                          {card.card.name}
                        </span>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {isUnusable ? (
                            <span className="text-[9px] px-1.5 py-0.5 bg-rose-600 text-white rounded-full font-bold">
                              ⛔ 不可用
                            </span>
                          ) : (
                            <>
                              {isUncapped && (
                                <span className="text-[9px] px-1 py-0.2 bg-blue-100 text-blue-700 rounded font-semibold" title="無上限回饋">
                                  無上限
                                </span>
                              )}
                              <span className={`text-[10px] font-bold px-1.5 rounded-full ${needsPlanSwitch
                                ? 'text-amber-700 bg-amber-100'
                                : 'text-green-700 bg-green-100'
                                }`}>
                                {strategyMode === 'amount' ? `$${estimatedReward} (${totalRate.toFixed(1)}%)` : `${totalRate.toFixed(1)}%`}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-wrap">
                        {strategyMode === 'max_rate' && needsPlanSwitch ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              useCardStore.getState().updateCardPlan(card.card.id, requiredPlan);
                            }}
                            className="text-[9px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-700 px-1.5 py-0.5 rounded-full flex items-center gap-0.5 transition-colors cursor-pointer shadow-2xs"
                            title={`點擊立即切換為「${requiredPlan}」`}
                          >
                            ⚡ 切換至「{requiredPlan}」
                          </button>
                        ) : (card.rewardInfo.selectedPlan || requiredPlan) ? (
                          <span className="text-[9px] font-bold bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                            ✓ {card.rewardInfo.selectedPlan || requiredPlan}
                          </span>
                        ) : null}
                        {dateHint && (
                          <span className="text-[9px] font-medium text-amber-600 bg-amber-50 px-1 rounded">
                            {dateHint}
                          </span>
                        )}
                        <span className="text-[9px] text-muted-foreground truncate">
                          {paymentLabel}
                        </span>
                        {!isUnusable && (() => {
                          const appLink = getPaymentAppLink(paymentMethod);
                          if (!appLink) return null;
                          return (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                launchPaymentApp(appLink);
                              }}
                              className="text-[9px] font-bold text-primary bg-primary/10 hover:bg-primary/20 px-1.5 py-0.5 rounded-full whitespace-nowrap"
                              title={appLink.hint || appLink.label}
                            >
                              📱 {appLink.label}
                            </button>
                          );
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* 針對此店家 + 此支付方式的評價（含反讚原因比例、現金提醒與舊評價淡化） */}
                  <PaymentVoteControls
                    storeId={rec.store.id}
                    storeName={rec.store.name}
                    cardId={card.card.id}
                    cardName={card.card.name}
                    paymentMethod={paymentMethod}
                    paymentLabel={paymentLabel}
                    compact={true}
                  />
                </div>
              );
            })}

            {/* 若推薦神卡被回報不可用，移到排序最後並變色警示 */}
            {promotedCard && (() => {
              const pMethod = promotedCard.bestReward.paymentMethod || 'physical';
              const pLabel = mobilePayments.find(m => m.id === pMethod)?.name || '實體卡';
              const pKey = makePaymentFeedbackKey(rec.store.id, promotedCard.card.id, pMethod);
              const pUnusable = isPaymentOptionUnusable({
                storeId: rec.store.id,
                cardId: promotedCard.card.id,
                paymentMethod: pMethod,
                cloudStats: cloudFeedbackByTarget[pKey],
                localFeedback: feedbackMap[pKey],
              });
              if (!pUnusable) return null;
              return (
                <div
                  key={`promoted-unusable-${promotedCard.card.id}`}
                  className="flex-shrink-0 snap-start flex flex-col justify-between rounded-lg px-2.5 py-2 border bg-rose-500/10 border-rose-400/60 opacity-75 dark:bg-rose-950/30 dark:border-rose-700/60 min-w-[240px] max-w-[290px]"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold bg-rose-600 text-white">
                      ✕
                    </div>
                    <div className="w-11 h-7 rounded-md bg-muted overflow-hidden flex-shrink-0 border border-border/60 grayscale">
                      <CardAvatar bank={promotedCard.card.bank} name={promotedCard.card.name} imageUrl={promotedCard.card.imageUrl} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="text-[11px] font-bold truncate line-through text-rose-700 dark:text-rose-300">
                          {promotedCard.card.name}
                        </span>
                        <span className="text-[9px] px-1.5 py-0.5 bg-rose-600 text-white rounded-full font-bold flex-shrink-0">
                          ⛔ 不可用
                        </span>
                      </div>
                      <span className="text-[9px] text-muted-foreground">{pLabel}</span>
                    </div>
                  </div>
                  <PaymentVoteControls
                    storeId={rec.store.id}
                    storeName={rec.store.name}
                    cardId={promotedCard.card.id}
                    cardName={promotedCard.card.name}
                    paymentMethod={pMethod}
                    paymentLabel={pLabel}
                    compact={true}
                  />
                </div>
              );
            })()}
          </div>

          {/* Dot indicators */}
          {displayCards.length > 1 && (
            <div className="flex items-center justify-center gap-1.5 pb-2.5" onClick={e => e.stopPropagation()}>
              {displayCards.map((_, i) => (
                <button
                  key={i}
                  onClick={() => scrollTo(i)}
                  className={`rounded-full transition-all duration-200 ${i === activeIdx
                    ? 'bg-primary w-4 h-1.5'
                    : 'bg-muted-foreground/30 w-1.5 h-1.5'
                    }`}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground py-2 text-center bg-background rounded-xl border border-border/50">
          沒有適用的推薦，建議使用現金
        </p>
      )}

      {/* 若在「推薦更強神卡」模式下且手頭卡片已是市場最高，正面提示使用者不用多辦卡 */}
      {strategyMode === 'max_rate' && !promotedCard && hasCards && (
        <div className="mt-2.5 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          <div className="text-xs">
            <span className="font-extrabold">🎉 不用多辦卡，你的卡已經夠用了！</span>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              您現有卡片回饋（{displayCards[0]?.rewardInfo.totalRate.toFixed(1)}%）已超越市場未持有的卡片，無需額外申辦。
            </p>
          </div>
        </div>
      )}

      {/* 聯盟行銷推廣卡情報橫幅 */}
      <AffiliatePromoBanner recommendation={promotedCard ?? null} />
    </div>
  );
}

export default function Home() {
  const {
    ownedCardIds,
    ownedPaymentMethods,
    customCards,
    currentLocation,
    setCurrentLocation,
    userNationality,
    googleMapsApiKey,
    googleMapsQuotaExceeded,
    setGoogleMapsQuotaExceeded,
    setPendingStoreId,
    strategyMode,
    setStrategyMode,
    spendAmount,
    setSpendAmount,
    pageViewCount,
    usageCount,
    feedbackMap,
    recordPageView,
    recordUsage,
    promotedCards,
    fetchPromotedCards,
    cloudCards,
    fetchCloudCards,
    storeCashAlerts,
    fetchCloudFeedback,
    searchRadius,
    searchResultLimit,
    manualFloor,
    storeSubmissions,
    fetchStoreSubmissions,
  } = useCardStore();
  const router = useRouter();
  const [locationStatus, setLocationStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [nearbyStores, setNearbyStores] = useState<Store[]>(() =>
    mockStores.map(s => getLocalizedStore(s, userNationality))
  );
  const [currentFloor, setCurrentFloor] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [editingStore, setEditingStore] = useState<Store | null>(null);

  // 進入頁面時累積記錄瀏覽次數，並動態自 Supabase 讀取最新聯盟行銷、雲端信用卡設定與社群評價
  useEffect(() => {
    recordPageView();
    fetchPromotedCards();
    fetchCloudCards();
    fetchCloudFeedback();
    fetchStoreSubmissions();
  }, [recordPageView, fetchPromotedCards, fetchCloudCards, fetchCloudFeedback, fetchStoreSubmissions]);

  // 純反應式即時重算：一旦錢包內容、方案、策略模式、金額或篩選條件變更，零延遲瞬間重算排序
  const { recommendations, extraCategories } = useMemo(() => {
    const allCards = getMergedCards(cloudCards.length ? cloudCards : mockCards, customCards);

    const distances = nearbyStores.map(store => ({
      store,
      distance: currentLocation
        ? getDistance(currentLocation.lat, currentLocation.lng, store.lat, store.lng)
        : getDistance(25.0422, 121.5332, store.lat, store.lng),
    }));

    distances.sort((a, b) => a.distance - b.distance);

    const radiusKm = (searchRadius || 500) / 1000;
    const withinRadius = distances.filter(d => d.distance <= radiusKm);
    const pool = withinRadius.length > 0 ? withinRadius : distances;

    // 收集半徑內額外出現的分類（排除已內建的 3 個常用分類）
    const presetIds = new Set(COMMON_CATEGORIES.map(c => c.id));
    const extras = Array.from(new Set(pool.map(d => d.store.category))).filter(
      cat => cat && !presetIds.has(cat) && cat !== '速食'
    );

    const q = searchQuery.trim().toLowerCase();
    const filteredPool = pool.filter(({ store }) => {
      const matchSearch =
        !q ||
        store.name.toLowerCase().includes(q) ||
        store.category.toLowerCase().includes(q);
      const matchCategory =
        selectedCategories.length === 0 ||
        selectedCategories.some(cat => storeMatchesCategory(store, cat));
      return matchSearch && matchCategory;
    });

    const limit = Math.max(1, searchResultLimit || 5);
    let sliced = filteredPool;
    if (filteredPool.length > limit) {
      const cutoffMeters = Math.round(filteredPool[limit - 1].distance * 1000);
      sliced = filteredPool.filter((d, idx) => idx < limit || Math.round(d.distance * 1000) <= cutoffMeters);
    }

    const recs = sliced.map(d => {
      const verifiedSub = (storeSubmissions[d.store.id] || []).find(s => s.status === 'verified');
      const bestCards = getBestCardsForStore(
        d.store.id,
        ownedCardIds,
        ownedPaymentMethods,
        allCards,
        d.store.category,
        {
          strategy: strategyMode,
          spendAmount,
          currentDate: new Date(),
          verifiedSupportedMethods: verifiedSub?.supportedMethods,
          cashOnly: verifiedSub?.cashOnly,
        }
      );
      return {
        store: d.store,
        distance: d.distance,
        bestCards
      };
    });

    return { recommendations: recs, extraCategories: extras };
  }, [nearbyStores, ownedCardIds, ownedPaymentMethods, customCards, cloudCards, strategyMode, spendAmount, currentLocation, searchResultLimit, searchRadius, searchQuery, selectedCategories, storeSubmissions]);

  const toggleCategory = (cat: string) => {
    setSelectedCategories(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  const filteredRecommendations = recommendations;

  const fetchAndSetStores = async (latitude: number, longitude: number, forceRefresh = false) => {
    try {
      const { stores: apiStores, quotaExceeded } = await fetchNearbyStoresCached({
        lat: latitude,
        lng: longitude,
        lang: userNationality || 'zh-TW',
        radius: searchRadius || 500,
        apiKey: googleMapsApiKey,
        forceRefresh,
      });

      if (quotaExceeded) {
        setGoogleMapsQuotaExceeded(true);
      }

      let fetchedStores: Store[] = apiStores;

      if (fetchedStores.length === 0) {
        fetchedStores = mockStores.map(s => getLocalizedStore(s, userNationality));
      } else {
        fetchedStores = fetchedStores.map(s => getLocalizedStore(s, userNationality));
      }

      setNearbyStores(fetchedStores);
      setLocationStatus('success');
    } catch (error) {
      console.error(error);
      setLocationStatus('error');
    }
  };

  const locateAndRecommend = (forceRefresh = false) => {
    setLocationStatus('loading');
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude, altitude } = position.coords;

          // Calculate approximate floor based on altitude (assuming ~3m per floor, baseline 0)
          const floor = altitude ? Math.max(1, Math.round(altitude / 3)) : 1;
          setCurrentFloor(floor);
          setCurrentLocation(latitude, longitude);

          fetchAndSetStores(latitude, longitude, forceRefresh);
        },
        () => {
          setLocationStatus('error');
        },
        { enableHighAccuracy: true }
      );
    } else {
      setLocationStatus('error');
    }
  };

  useEffect(() => {
    const lang = userNationality || 'zh-TW';
    if (!currentLocation) {
      if (locationStatus === 'idle') {
        const timer = setTimeout(() => {
          locateAndRecommend(false);
        }, 0);
        return () => clearTimeout(timer);
      }
      return;
    }

    // 位移門檻 (80m) + 1,000ms 防抖：未超過門檻且已有快取時不重複打 API
    const delay = shouldFetchForMovement(currentLocation.lat, currentLocation.lng, lang, searchRadius || 500)
      ? GPS_DEBOUNCE_MS
      : 0;
    const timer = setTimeout(() => {
      setLocationStatus('loading');
      fetchAndSetStores(currentLocation.lat, currentLocation.lng, false);
    }, delay);
    return () => clearTimeout(timer);
  }, [currentLocation?.lat, currentLocation?.lng, userNationality, googleMapsApiKey, searchRadius]);

  const renderRecommendation = (rec: StoreRecommendation, index: number) => {
    const isNearest = index === 0;

    let label = '';
    if (index === 0) label = '最近店家';
    else if (index === 1) label = '第二近店家';
    else if (index === 2) label = '第三近店家';
    else if (index === 3) label = '第四近店家';
    else if (index === 4) label = '第五近店家';
    else label = `第 ${index + 1} 近（同距）`;

    const liveBestCards = rec.bestCards;
    const hasCards = liveBestCards.length > 0;
    // 最多顯示前 3 名
    const displayCards = liveBestCards.slice(0, 3);

    const allCards = getMergedCards(cloudCards.length ? cloudCards : mockCards, customCards);

    const promotedCard = getPromotedCardRecommendation(
      rec.store.id,
      ownedCardIds,
      allCards,
      liveBestCards[0],
      rec.store.category,
      { strategy: strategyMode, spendAmount, currentDate: new Date(), promotedCards }
    );

    const liveRec = { ...rec, bestCards: liveBestCards };
    const hasLocalCashReport = Object.entries(feedbackMap).some(
      ([k, v]) =>
        (k === rec.store.id || k.startsWith(`${rec.store.id}::`)) &&
        v.type === 'down' &&
        Boolean(v.reason && (v.reason.includes('不可用信用卡') || v.reason.includes('只收現金')))
    );

    return (
      <CardRecommendationItem
        key={rec.store.id}
        rec={liveRec}
        displayCards={displayCards}
        isNearest={isNearest}
        label={label}
        cashAlert={storeCashAlerts[rec.store.id]}
        hasLocalCashReport={hasLocalCashReport}
        hasCards={hasCards}
        onPress={() => { setPendingStoreId(rec.store.id); router.push('/location'); }}
        onEditPayment={() => setEditingStore(rec.store)}
        strategyMode={strategyMode}
        promotedCard={promotedCard}
      />
    );
  };


  return (
    <div className="w-full max-w-6xl mx-auto px-4 pt-6 pb-24 md:pb-12 relative">
      {/* Header / Wallet Link (only show if big buttons are hidden) */}
      {ownedCardIds.length > 0 && (
        <div className="md:hidden absolute top-5 right-4">
          <Link href="/dashboard" className="p-2 bg-card border border-border rounded-full shadow-sm text-primary hover:bg-primary/5 flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 左欄（桌機版）：標題、策略切換、搜尋欄、統計 */}
        <div className="lg:col-span-4 space-y-5">
          {/* Hero Section */}
          <div className="text-center lg:text-left space-y-2">
            <Link href="/">
              <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-br from-primary to-primary/60 bg-clip-text text-transparent hover:opacity-80 transition-opacity">
                PaySmart
              </h1>
            </Link>
            <p className="text-muted-foreground text-sm">尋找最划算的支付組合</p>
          </div>

          {/* 策略切換：金額精算 vs 傻人無上限 */}
          {ownedCardIds.length > 0 && (
            <div className="p-3.5 bg-card border border-border rounded-2xl shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  推薦模式
                </span>
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-muted-foreground/80" />
                  {new Date().toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric', weekday: 'short' })}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1 bg-muted/60 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setStrategyMode('amount')}
                  className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-xs font-bold transition-all ${strategyMode === 'amount'
                    ? 'bg-background text-foreground shadow-xs border border-border/60'
                    : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                  <Calculator className="w-3.5 h-3.5 text-primary" />
                  精算用卡
                </button>
                <button
                  type="button"
                  onClick={() => setStrategyMode('uncapped')}
                  className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-xs font-bold transition-all ${strategyMode === 'uncapped'
                    ? 'bg-background text-foreground shadow-xs border border-border/60'
                    : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                  <InfinityIcon className="w-3.5 h-3.5 text-blue-600" />
                  懶人刷卡
                </button>
                <button
                  type="button"
                  onClick={() => setStrategyMode('max_rate')}
                  className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-xs font-bold transition-all ${strategyMode === 'max_rate'
                    ? 'bg-background text-foreground shadow-xs border border-border/60'
                    : 'text-muted-foreground hover:text-foreground'
                    }`}
                  title="推薦更強神卡"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  推薦更強神卡
                </button>
              </div>

              {strategyMode === 'amount' && (
                <div className="flex items-center justify-between pt-1 border-t border-border/40">
                  <span className="text-[11px] text-muted-foreground">預計消費金額：</span>
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-muted-foreground">$</span>
                    <input
                      type="number"
                      min="1"
                      step="100"
                      value={spendAmount}
                      onChange={(e) => setSpendAmount(Math.max(1, Number(e.target.value) || 0))}
                      className="w-20 px-2 py-0.5 text-right text-xs font-bold bg-background border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <span className="text-[11px] text-muted-foreground">元</span>
                  </div>
                </div>
              )}
              {strategyMode === 'uncapped' && (
                <p className="text-[10px] text-muted-foreground leading-tight">
                  💡 懶人刷卡：自動過濾有每月加碼回饋上限的卡片，大額刷卡或懶人無腦刷不卡關。
                </p>
              )}
              {strategyMode === 'max_rate' && (
                <p className="text-[10px] text-muted-foreground leading-tight">
                  💡 推薦更強神卡：比對市場中未在錢包的卡片，若有回饋更高之神卡將優先推薦；若無更高則照舊推薦您現有的最佳卡片。
                </p>
              )}
            </div>
          )}

          {/* Main Actions (Hidden after setup) */}
          {ownedCardIds.length === 0 && (
            <div className="grid grid-cols-2 gap-3">
              <Link href="/location" className="flex flex-col items-center justify-center p-4 bg-card border border-border rounded-3xl shadow-sm hover:shadow-md transition-shadow">
                <MapPin className="w-8 h-8 text-primary mb-2" />
                <h2 className="text-sm font-bold">地圖搜尋</h2>
              </Link>

              <Link href="/dashboard" className="flex flex-col items-center justify-center p-4 bg-card border border-border rounded-3xl shadow-sm hover:shadow-md transition-shadow">
                <CreditCard className="w-8 h-8 text-primary mb-2" />
                <h2 className="text-sm font-bold">我的錢包</h2>
              </Link>
            </div>
          )}

          {/* Search Bar */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-muted-foreground ml-1">搜尋附近店家</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  recordUsage();
                }}
                placeholder="搜尋特定店家 (如：全聯、7-11)"
                className="w-full h-11 pl-10 pr-4 rounded-full border border-border bg-background shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
              />
            </div>
          </div>

          {/* 桌機版左側統計看板 */}
          <div className="hidden lg:block pt-2 border-t border-border/60">
            <div className="bg-card/70 backdrop-blur-xs border border-border/70 rounded-2xl p-4 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                    📊
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">使用數據即時統計</h4>
                    <p className="text-[10px] text-muted-foreground">即時記錄系統瀏覽與精算使用次數</p>
                  </div>
                </div>
                <span className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  即時
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-background/90 p-2.5 rounded-xl border border-border/50 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-muted-foreground text-[11px]">
                    <Eye className="w-3.5 h-3.5 text-blue-500" />
                    <span>累積瀏覽</span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-lg font-black text-foreground">{pageViewCount}</span>
                    <span className="text-[10px] text-muted-foreground font-medium">次</span>
                  </div>
                </div>

                <div className="bg-background/90 p-2.5 rounded-xl border border-border/50 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-muted-foreground text-[11px]">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>累積使用</span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-lg font-black text-foreground">{usageCount}</span>
                    <span className="text-[10px] text-muted-foreground font-medium">次</span>
                  </div>
                </div>

                <div className="bg-background/90 p-2.5 rounded-xl border border-border/50 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-muted-foreground text-[11px]">
                    <CreditCard className="w-3.5 h-3.5 text-primary" />
                    <span>持有卡片</span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-lg font-black text-foreground">{ownedCardIds.length}</span>
                    <span className="text-[10px] text-muted-foreground font-medium">張</span>
                  </div>
                </div>

                <div className="bg-background/90 p-2.5 rounded-xl border border-border/50 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-muted-foreground text-[11px]">
                    <ThumbsUp className="w-3.5 h-3.5 text-emerald-500" />
                    <span>店家反饋</span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-lg font-black text-foreground">{Object.keys(feedbackMap).length}</span>
                    <span className="text-[10px] text-muted-foreground font-medium">筆</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 右欄（桌機版）：當前位置推薦 */}
        <div className="lg:col-span-8 w-full">
          {/* 配額上限警告 */}
          {googleMapsQuotaExceeded && (
            <div className="mb-4 p-3.5 bg-amber-500/15 border-2 border-amber-500/40 rounded-2xl flex items-center justify-between gap-2 animate-pulse">
              <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200 font-medium">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>Google Maps API 金鑰已達調用上限！</span>
              </div>
              <Link href="/profile" className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg whitespace-nowrap shadow-xs">
                更新金鑰
              </Link>
            </div>
          )}

        {ownedCardIds.length === 0 ? (
          <div className="p-5 bg-card border border-primary/20 rounded-3xl shadow-sm text-center space-y-3">
            <Info className="w-8 h-8 text-primary mx-auto" />
            <h2 className="font-bold">歡迎使用 PaySmart</h2>
            <p className="text-sm text-muted-foreground">先到「我的錢包」設定您擁有的信用卡，我們才能為您推薦最佳支付方式哦！</p>
            <Link href="/dashboard" className="inline-block px-4 py-2 bg-primary text-primary-foreground rounded-full text-sm font-medium">
              前往設定錢包
            </Link>
          </div>
        ) : (
          <div className="p-5 bg-card border border-border rounded-3xl shadow-sm relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary/40 to-primary"></div>

            <div className="flex justify-between items-center mb-3">
              <h2 className="font-bold flex items-center gap-2">
                <Navigation className="w-5 h-5 text-primary" />
                當前位置推薦
              </h2>
              <div className="flex items-center gap-2">
                {(() => {
                  const effFloor = manualFloor !== null ? manualFloor : currentFloor;
                  if (effFloor === null) return null;
                  const floorText = effFloor < 0 ? `B${Math.abs(effFloor)}` : `${effFloor}F`;
                  return (
                    <span className="text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-full">
                      {manualFloor !== null ? `設定 ${floorText}` : `約 ${floorText}`}
                    </span>
                  );
                })()}
                <button onClick={() => locateAndRecommend(true)} className="text-xs text-primary bg-primary/10 px-2 py-1 rounded-full hover:bg-primary/20 transition-colors">
                  重新定位
                </button>
              </div>
            </div>

            {/* 常用分類快速篩選（固定顯示於當前位置推薦下方） */}
            <div className="flex flex-wrap gap-1.5 mb-4">
              <button
                type="button"
                onClick={() => setSelectedCategories([])}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${selectedCategories.length === 0
                  ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                  : 'bg-muted/60 text-muted-foreground border-border hover:border-primary/50 hover:text-foreground'
                  }`}
              >
                全部
              </button>
              {COMMON_CATEGORIES.map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${selectedCategories.includes(cat.id)
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                    : 'bg-muted/60 text-muted-foreground border-border hover:border-primary/50 hover:text-foreground'
                    }`}
                >
                  {cat.label}
                </button>
              ))}
              {locationStatus === 'success' && extraCategories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${selectedCategories.includes(cat)
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                    : 'bg-muted/60 text-muted-foreground border-border hover:border-primary/50 hover:text-foreground'
                    }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {locationStatus === 'loading' && (
              <div className="flex flex-col items-center py-8 text-muted-foreground">
                <Loader2 className="w-8 h-8 animate-spin mb-3 text-primary" />
                <p className="text-sm font-medium">正在尋找附近店家與最佳支付...</p>
              </div>
            )}

            {locationStatus === 'error' && (
              <div className="text-center py-6">
                <p className="text-sm text-destructive mb-2">無法取得定位，請確認是否開啟定位權限。</p>
                <button onClick={() => locateAndRecommend(true)} className="text-sm underline text-muted-foreground">
                  重試
                </button>
              </div>
            )}

            {locationStatus === 'success' && (
              <div className="space-y-3">
                {filteredRecommendations.length > 0 ? (
                  <div className="space-y-1">
                    {filteredRecommendations.map((rec, idx) => renderRecommendation(rec, idx))}
                  </div>
                ) : (
                  <div className="text-center py-6 space-y-2">
                    <p className="text-sm text-muted-foreground">附近找不到符合此分類的店家</p>
                    {selectedCategories.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategories([])}
                        className="text-xs font-bold text-primary underline hover:opacity-80"
                      >
                        顯示全部分類
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        </div>
      </div>

      {/* 手機版底部瀏覽次數與使用次數統計看板 */}
      <div className="lg:hidden w-full mt-6 pt-4 border-t border-border/60">
        <div className="bg-card/70 backdrop-blur-xs border border-border/70 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                📊
              </div>
              <div>
                <h4 className="text-xs font-bold text-foreground">使用數據即時統計</h4>
                <p className="text-[10px] text-muted-foreground">即時記錄系統瀏覽與精算使用次數</p>
              </div>
            </div>
            <span className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              即時統計
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-background/90 p-2.5 rounded-xl border border-border/50 shadow-2xs">
              <div className="flex items-center gap-1.5 text-muted-foreground text-[11px]">
                <Eye className="w-3.5 h-3.5 text-blue-500" />
                <span>累積瀏覽次數</span>
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-lg font-black text-foreground">{pageViewCount}</span>
                <span className="text-[10px] text-muted-foreground font-medium">次</span>
              </div>
            </div>

            <div className="bg-background/90 p-2.5 rounded-xl border border-border/50 shadow-2xs">
              <div className="flex items-center gap-1.5 text-muted-foreground text-[11px]">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>累積使用次數</span>
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-lg font-black text-foreground">{usageCount}</span>
                <span className="text-[10px] text-muted-foreground font-medium">次</span>
              </div>
            </div>

            <div className="bg-background/90 p-2.5 rounded-xl border border-border/50 shadow-2xs">
              <div className="flex items-center gap-1.5 text-muted-foreground text-[11px]">
                <CreditCard className="w-3.5 h-3.5 text-primary" />
                <span>錢包持有卡片</span>
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-lg font-black text-foreground">{ownedCardIds.length}</span>
                <span className="text-[10px] text-muted-foreground font-medium">張</span>
              </div>
            </div>

            <div className="bg-background/90 p-2.5 rounded-xl border border-border/50 shadow-2xs">
              <div className="flex items-center gap-1.5 text-muted-foreground text-[11px]">
                <ThumbsUp className="w-3.5 h-3.5 text-emerald-500" />
                <span>店家反饋累積</span>
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-lg font-black text-foreground">{Object.keys(feedbackMap).length}</span>
                <span className="text-[10px] text-muted-foreground font-medium">筆</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <StorePaymentEditModal
        store={editingStore}
        onClose={() => setEditingStore(null)}
      />
    </div>
  );
}

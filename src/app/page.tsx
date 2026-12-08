"use client";

import Link from "next/link";
import { Search, MapPin, CreditCard, Navigation, Loader2, Info, Building2, ThumbsUp, ThumbsDown, AlertTriangle, ChevronRight, Calendar, Sparkles, Infinity as InfinityIcon, Calculator, Flame, CheckCircle2, AlertCircle, Eye, Activity } from "lucide-react";
import { useEffect, useRef, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useCardStore, StoreFeedback } from "@/store/useCardStore";
import { mockStores, mockCards, Store, mobilePayments } from "@/data/mockData";
import { getBestCardsForStore, getPromotedCardRecommendation, getMergedCards, EvaluatedReward, StrategyMode, PromotedCardRecommendation } from "@/utils/cardUtils";
import { getLocalizedStore } from "@/utils/storeLocalization";
import { CardAvatar } from "@/components/ui/CardAvatar";
import { AffiliatePromoBanner } from "@/components/features/AffiliatePromoBanner";
import { fetchNearbyStoresCached, shouldFetchForMovement, GPS_DEBOUNCE_MS } from "@/lib/placesCache";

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

interface StoreRecommendation {
  store: Store;
  distance: number;
  bestCards: EvaluatedReward[];
}

const DOWNVOTE_REASONS = [
  { id: 'no_credit_card', label: '不可用信用卡', icon: '💳', desc: '店家不支援刷卡或無此行動支付' },
  { id: 'no_reward', label: '沒有回饋', icon: '📉', desc: '實際消費未獲回饋或趴數不符' },
  { id: 'system_error', label: '系統失誤', icon: '🤖', desc: '店家分類錯誤或活動條件不符' },
  { id: 'other', label: '其他原因', icon: '💬', desc: '其他資訊異常' },
];

// ── 推薦卡片 Carousel 組件（含 dot 指示器與反饋原因選擇器）─────────────
function CardRecommendationItem({
  rec,
  displayCards,
  isNearest,
  label,
  currentFeedback,
  onSetFeedback,
  onClearFeedback,
  hasCards,
  onPress,
  strategyMode,
  spendAmount,
  promotedCard
}: {
  rec: StoreRecommendation;
  displayCards: EvaluatedReward[];
  isNearest: boolean;
  label: string;
  currentFeedback?: StoreFeedback;
  onSetFeedback: (type: 'up' | 'down', reason?: string) => void;
  onClearFeedback: () => void;
  hasCards: boolean;
  onPress: () => void;
  strategyMode: StrategyMode;
  spendAmount: number;
  promotedCard?: PromotedCardRecommendation | null;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [showReasons, setShowReasons] = useState(false);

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

  const topCard = displayCards[0];
  const topBadgeText = strategyMode === 'amount' && topCard
    ? `預估回饋 $${topCard.rewardInfo.estimatedReward}`
    : topCard ? `最高 ${topCard.rewardInfo.totalRate.toFixed(1)}%` : '';

  return (
    <div
      onClick={onPress}
      className={`p-4 rounded-2xl border cursor-pointer transition-all hover:shadow-md active:scale-[0.98] ${isNearest ? 'border-primary/50 bg-primary/5' : 'border-border bg-card/50 mt-3'}`}
    >
      <div className="flex justify-between items-start mb-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <p className={`text-xs font-bold px-2 py-0.5 rounded-sm ${isNearest ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
              {label}
            </p>
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              {rec.distance < 1 ? `${(rec.distance * 1000).toFixed(0)}m` : `${rec.distance.toFixed(1)}km`}
            </span>
          </div>
          <h3 className="font-bold text-lg leading-tight">{rec.store.name}</h3>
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
                <span className="ml-1 text-[10px] text-muted-foreground/60">（左右滑動）</span>
              )}
            </span>
            <div className="flex items-center gap-2">
              <span className="inline-block px-2 py-0.5 bg-green-100 text-green-700 text-xs font-bold rounded-full">
                {topBadgeText}
              </span>
              <div className="flex items-center gap-1 border-l pl-2" onClick={e => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => {
                    if (currentFeedback?.type === 'up') {
                      onClearFeedback();
                    } else {
                      onSetFeedback('up');
                      setShowReasons(false);
                    }
                  }}
                  className={`p-1 rounded-full transition-all hover:bg-muted ${currentFeedback?.type === 'up' ? 'text-green-600 bg-green-50 ring-1 ring-green-400' : 'text-muted-foreground'}`}
                  title="推薦準確 (好評)"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (currentFeedback?.type === 'down') {
                      setShowReasons(prev => !prev);
                    } else {
                      setShowReasons(true);
                    }
                  }}
                  className={`p-1 rounded-full transition-all hover:bg-muted ${currentFeedback?.type === 'down' ? 'text-red-600 bg-red-50 ring-1 ring-red-400' : 'text-muted-foreground'}`}
                  title="回饋有誤 (反讚並反饋原因)"
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 反讚原因選擇器 (不可用信用卡 / 沒有回饋 / 系統失誤等) */}
          {showReasons && (
            <div
              className="mx-3 my-2 p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold text-destructive flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  請選擇反讚原因（讓大家與系統知道）：
                </span>
                <button
                  type="button"
                  onClick={() => setShowReasons(false)}
                  className="text-muted-foreground hover:text-foreground text-xs p-0.5"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {DOWNVOTE_REASONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onSetFeedback('down', r.label);
                      setShowReasons(false);
                    }}
                    className={`text-left p-2 rounded-lg border text-xs transition-all flex flex-col ${currentFeedback?.type === 'down' && currentFeedback?.reason === r.label
                      ? 'bg-destructive/20 border-destructive text-destructive font-bold shadow-2xs'
                      : 'bg-background hover:bg-muted border-border text-foreground'
                      }`}
                  >
                    <span className="font-semibold flex items-center gap-1">
                      <span>{r.icon}</span> {r.label}
                    </span>
                    <span className="text-[10px] text-muted-foreground leading-tight mt-0.5">{r.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 已反饋原因通知條 */}
          {!showReasons && currentFeedback?.type === 'down' && (
            <div
              className="mx-3 my-1.5 flex items-center justify-between text-[11px] text-destructive bg-destructive/10 border border-destructive/20 px-2.5 py-1 rounded-lg animate-in fade-in duration-100"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="flex items-center gap-1 font-medium">
                <AlertCircle className="w-3 h-3 flex-shrink-0" />
                已反饋問題：<strong>{currentFeedback.reason || '不推薦'}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowReasons(true)}
                  className="text-destructive underline text-[10px] hover:opacity-80 font-semibold"
                >
                  修改原因
                </button>
                <button
                  type="button"
                  onClick={() => onClearFeedback()}
                  className="text-muted-foreground hover:text-destructive text-[10px] font-bold"
                  title="清除反饋"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {!showReasons && currentFeedback?.type === 'up' && (
            <div
              className="mx-3 my-1.5 flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg animate-in fade-in duration-100"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="flex items-center gap-1 font-medium">
                <CheckCircle2 className="w-3 h-3 flex-shrink-0" />
                已標記此店家回饋準確
              </span>
              <button
                type="button"
                onClick={() => onClearFeedback()}
                className="text-muted-foreground hover:text-emerald-700 text-[10px] font-bold"
                title="清除反饋"
              >
                ✕
              </button>
            </div>
          )}

          {/* Horizontal scroll carousel */}
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="flex gap-2 overflow-x-auto px-3 pb-2 pt-1 snap-x snap-mandatory scroll-smooth"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            onClick={e => e.stopPropagation()}
          >
            {/* 若市場推廣卡回饋高於手頭持卡，插入推薦申辦選項；無更高則照舊不顯示 */}
            {promotedCard && (
              <div
                key={`promoted-${promotedCard.card.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (promotedCard.card.affiliateUrl) {
                    window.open(promotedCard.card.affiliateUrl, '_blank', 'noopener,noreferrer');
                  }
                }}
                className="flex-shrink-0 snap-start flex items-center gap-2.5 rounded-lg px-2.5 py-2 border-2 border-amber-400/80 bg-gradient-to-r from-amber-50/90 via-orange-50/80 to-amber-50/90 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-amber-950/40 min-w-[220px] max-w-[280px] shadow-xs cursor-pointer hover:border-amber-500 transition-all group"
                title="點擊前往申辦"
              >
                <div className="flex-shrink-0 px-1.5 py-0.5 rounded-full flex items-center justify-center text-[10px] font-extrabold bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs">
                  推薦神卡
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
                    <span className="text-[9px] text-primary underline font-bold group-hover:text-primary/80">
                      申辦 →
                    </span>
                  </div>
                </div>
              </div>
            )}

            {displayCards.map((card, cardIdx) => {
              const { planMatched, requiredPlan, totalRate, paymentMethod, isUncapped, estimatedReward, dateHint } = card.rewardInfo;
              const needsPlanSwitch = !planMatched && !!requiredPlan;
              return (
                <div
                  key={`${card.card.id}-${cardIdx}`}
                  className={`flex-shrink-0 snap-start flex items-center gap-2.5 rounded-lg px-2.5 py-2 border min-w-[220px] max-w-[280px] ${needsPlanSwitch
                    ? 'bg-amber-50/60 border-amber-300/60 dark:bg-amber-950/30 dark:border-amber-700/40'
                    : 'bg-muted/40 border-border/40'
                    }`}
                >
                  {/* Rank badge */}
                  <div className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold ${cardIdx === 0 ? 'bg-yellow-400 text-yellow-900' :
                    cardIdx === 1 ? 'bg-zinc-300 text-zinc-700' :
                      'bg-amber-600/80 text-white'
                    }`}>
                    {cardIdx + 1}
                  </div>
                  {/* Card image */}
                  <div className="w-11 h-7 rounded-md bg-muted overflow-hidden flex-shrink-0 border border-border/60">
                    <CardAvatar bank={card.card.bank} name={card.card.name} imageUrl={card.card.imageUrl} />
                  </div>
                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="text-[11px] font-bold text-foreground truncate">{card.card.name}</span>
                      <div className="flex items-center gap-1 flex-shrink-0">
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
                        {mobilePayments.find(m => m.id === paymentMethod)?.name || '實體卡'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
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
    setStoreFeedback,
    clearStoreFeedback,
    promotedCards,
    fetchPromotedCards,
    cloudCards,
    fetchCloudCards,
  } = useCardStore();
  const router = useRouter();
  const [locationStatus, setLocationStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [nearbyStores, setNearbyStores] = useState<Store[]>(() =>
    mockStores.map(s => getLocalizedStore(s, userNationality))
  );
  const [currentFloor, setCurrentFloor] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);

  // 進入頁面時累積記錄瀏覽次數，並動態自 Supabase 讀取最新聯盟行銷與雲端信用卡設定
  useEffect(() => {
    recordPageView();
    fetchPromotedCards();
    fetchCloudCards();
  }, [recordPageView, fetchPromotedCards, fetchCloudCards]);

  // 純反應式即時重算：一旦錢包內容、方案、策略模式、金額變更，零延遲瞬間重算排序
  const recommendations: StoreRecommendation[] = useMemo(() => {
    const allCards = getMergedCards(cloudCards.length ? cloudCards : mockCards, customCards);

    const distances = nearbyStores.map(store => ({
      store,
      distance: currentLocation
        ? getDistance(currentLocation.lat, currentLocation.lng, store.lat, store.lng)
        : getDistance(25.0422, 121.5332, store.lat, store.lng),
    }));

    distances.sort((a, b) => a.distance - b.distance);

    return distances.slice(0, 10).map(d => {
      const bestCards = getBestCardsForStore(
        d.store.id,
        ownedCardIds,
        ownedPaymentMethods,
        allCards,
        d.store.category,
        { strategy: strategyMode, spendAmount, currentDate: new Date() }
      );
      return {
        store: d.store,
        distance: d.distance,
        bestCards
      };
    });
  }, [nearbyStores, ownedCardIds, ownedPaymentMethods, customCards, strategyMode, spendAmount, currentLocation]);


  const availableCategories = Array.from(new Set(recommendations.map(r => r.store.category)));

  const toggleCategory = (cat: string) => {
    setSelectedCategories(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  const filteredRecommendations = recommendations.filter(rec => {
    const matchSearch =
      rec.store.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rec.store.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchCategory =
      selectedCategories.length === 0 || selectedCategories.includes(rec.store.category);
    return matchSearch && matchCategory;
  });

  const fetchAndSetStores = async (latitude: number, longitude: number, forceRefresh = false) => {
    try {
      const { stores: apiStores, quotaExceeded } = await fetchNearbyStoresCached({
        lat: latitude,
        lng: longitude,
        lang: userNationality || 'zh-TW',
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
    const delay = shouldFetchForMovement(currentLocation.lat, currentLocation.lng, lang)
      ? GPS_DEBOUNCE_MS
      : 0;
    const timer = setTimeout(() => {
      setLocationStatus('loading');
      fetchAndSetStores(currentLocation.lat, currentLocation.lng, false);
    }, delay);
    return () => clearTimeout(timer);
  }, [currentLocation?.lat, currentLocation?.lng, userNationality, googleMapsApiKey]);

  const renderRecommendation = (rec: StoreRecommendation, index: number) => {
    const isNearest = index === 0;

    let label = '';
    if (index === 0) label = '最近店家';
    else if (index === 1) label = '第二近店家';
    else if (index === 2) label = '第三近店家';
    else if (index === 3) label = '第四近店家';
    else label = '第五近店家';

    const liveBestCards = rec.bestCards;
    const hasCards = liveBestCards.length > 0;
    // 最多顯示前 3 名
    const displayCards = liveBestCards.slice(0, 3);

    const allCards = getMergedCards(mockCards, customCards);

    const promotedCard = getPromotedCardRecommendation(
      rec.store.id,
      ownedCardIds,
      allCards,
      liveBestCards[0],
      rec.store.category,
      { strategy: strategyMode, spendAmount, currentDate: new Date(), promotedCards }
    );

    const liveRec = { ...rec, bestCards: liveBestCards };

    return (
      <CardRecommendationItem
        key={rec.store.id}
        rec={liveRec}
        displayCards={displayCards}
        isNearest={isNearest}
        label={label}
        currentFeedback={feedbackMap[rec.store.id]}
        onSetFeedback={(type, reason) => setStoreFeedback(rec.store.id, type, reason, undefined, rec.store.name)}
        onClearFeedback={() => clearStoreFeedback(rec.store.id)}
        hasCards={hasCards}
        onPress={() => { setPendingStoreId(rec.store.id); router.push('/location'); }}
        strategyMode={strategyMode}
        spendAmount={spendAmount}
        promotedCard={promotedCard}
      />
    );
  };


  return (
    <div className="flex flex-col items-center px-4 pt-8 pb-24 space-y-8 relative">
      {/* Header / Wallet Link (only show if big buttons are hidden) */}
      {ownedCardIds.length > 0 && (
        <div className="absolute top-6 right-4">
          <Link href="/dashboard" className="p-2 bg-card border border-border rounded-full shadow-sm text-primary hover:bg-primary/5 flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </Link>
        </div>
      )}

      {/* Hero Section */}
      <div className="text-center space-y-3">
        <Link href="/">
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-br from-primary to-primary/60 bg-clip-text text-transparent hover:opacity-80 transition-opacity">
            PaySmart
          </h1>
        </Link>
        <p className="text-muted-foreground">尋找最划算的支付組合</p>
      </div>

      {/* Quick Recommendation Widget */}
      <div className="w-full max-w-sm">
        {/* 策略切換：金額精算 vs 傻人無上限 */}
        {ownedCardIds.length > 0 && (
          <div className="mb-4 p-3 bg-card border border-border rounded-2xl shadow-sm space-y-2.5">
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

            <div className="flex justify-between items-center mb-4">
              <h2 className="font-bold flex items-center gap-2">
                <Navigation className="w-5 h-5 text-primary" />
                當前位置推薦
              </h2>
              <div className="flex items-center gap-2">
                {currentFloor !== null && (
                  <span className="text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-full">
                    約 {currentFloor}F
                  </span>
                )}
                <button onClick={() => locateAndRecommend(true)} className="text-xs text-primary bg-primary/10 px-2 py-1 rounded-full hover:bg-primary/20 transition-colors">
                  重新定位
                </button>
              </div>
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

            {locationStatus === 'success' && recommendations.length > 0 && (
              <div className="space-y-3">
                {/* 類型篩選 chips */}
                {availableCategories.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setSelectedCategories([])}
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${selectedCategories.length === 0
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-muted/60 text-muted-foreground border-border hover:border-primary/50 hover:text-foreground'
                        }`}
                    >
                      全部
                    </button>
                    {availableCategories.map(cat => (
                      <button
                        key={cat}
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
                )}

                {filteredRecommendations.length > 0 ? (
                  <div className="space-y-1">
                    {filteredRecommendations.map((rec, idx) => renderRecommendation(rec, idx))}
                  </div>
                ) : (
                  <p className="text-sm text-center py-4 text-muted-foreground">找不到符合的店家</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Actions (Hidden after setup) */}
      {ownedCardIds.length === 0 && (
        <div className="grid grid-cols-2 w-full max-w-sm gap-4">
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
      <div className="w-full max-w-sm flex flex-col gap-2">
        <label className="text-sm font-medium text-muted-foreground ml-2">搜尋附近店家</label>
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
            className="w-full h-12 pl-10 pr-4 rounded-full border border-border bg-background shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
        </div>
      </div>

      {/* 底部瀏覽次數與使用次數統計看板 */}
      <div className="w-full max-w-sm pt-2 border-t border-border/60">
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
    </div>
  );
}

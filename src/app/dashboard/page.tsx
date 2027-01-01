"use client";

import { useState, useEffect } from "react";
import { useCardStore } from "@/store/useCardStore";
import { mockCards, mobilePayments, CreditCard, CardReward, PaymentMethod } from "@/data/mockData";
import { getMergedCards } from "@/utils/cardUtils";
import { CardPlanComparison } from "@/components/features/CardPlanComparison";
import { CardAvatar } from "@/components/ui/CardAvatar";
import {
  CheckCircle2, ArrowLeft, Settings, Smartphone, ChevronDown, ChevronUp,
  Search, X, Loader2, Sparkles, AlertTriangle, Plus, Wallet,
  CreditCard as CreditCardIcon, Trash2, ChevronRight, Check, KeyRound,
  ThumbsUp, ThumbsDown, AlertCircle, ExternalLink
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const TAIWAN_BANKS = [
  "中國信託", "國泰世華", "玉山銀行", "台北富邦", "台新銀行",
  "永豐銀行", "聯邦銀行", "星展銀行", "匯豐銀行", "兆豐銀行",
  "第一銀行", "華南銀行", "彰化銀行", "合作金庫", "土地銀行",
  "臺灣企銀", "臺灣銀行", "上海商銀", "遠東商銀", "凱基銀行",
  "新光銀行", "王道銀行", "樂天信用卡", "渣打銀行", "陽信銀行",
  "台中銀行", "元大銀行", "美國運通", "自訂銀行"
];

const BANK_OFFICIAL_CARD_URLS: Record<string, string> = {
  "中國信託": "https://www.ctbcbank.com/twrbo/zh_tw/cc_index/cc_product/cc_introduction_index.html",
  "國泰世華": "https://www.cathay-cube.com.tw/cathaybk/personal/product/credit-card/cards",
  "玉山銀行": "https://www.esunbank.com/zh-tw/personal/credit-card/intro",
  "台北富邦": "https://www.fubon.com/banking/personal/credit_card/all_card/all_card.htm",
  "台新銀行": "https://www.taishinbank.com.tw/TSB/personal/credit/intro/overview/",
  "永豐銀行": "https://bank.sinopac.com/sinopacBT/personal/credit-card/introduction/list.html",
  "聯邦銀行": "https://card.ubot.com.tw/eCard/CreditCard/index.aspx",
  "星展銀行": "https://www.dbs.com.tw/personal-zh/cards/credit-cards/default.page",
  "匯豐銀行": "https://www.hsbc.com.tw/credit-cards/",
  "兆豐銀行": "https://www.megabank.com.tw/personal/credit-card/card/overview",
  "第一銀行": "https://card.firstbank.com.tw/sites/card/TouchPortal",
  "華南銀行": "https://www.hncb.com.tw/wps/portal/HNCB/card/card-intro",
  "彰化銀行": "https://www.bankchb.com/frontend/bonusDetail.html",
  "合作金庫": "https://www.tcb-bank.com.tw/personal-banking/credit-card/intro/overview",
  "土地銀行": "https://www.landbank.com.tw/",
  "臺灣企銀": "https://www.tbb.com.tw/",
  "臺灣銀行": "https://www.bot.com.tw/",
  "上海商銀": "https://www.scsb.com.tw/content/card/card03.html",
  "遠東商銀": "https://www.feib.com.tw/foreign-exchange/credit-card",
  "凱基銀行": "https://www.kgibank.com.tw/zh-tw/personal/credit-card",
  "新光銀行": "https://www.skbank.com.tw/",
  "王道銀行": "https://www.o-bank.com/retail/debit-card",
  "樂天信用卡": "https://www.card.rakuten.com.tw/",
  "渣打銀行": "https://www.sc.com/tw/credit-cards/",
  "陽信銀行": "https://www.sunnybank.com.tw/",
  "台中銀行": "https://www.tcbbank.com.tw/",
  "元大銀行": "https://www.yuantabank.com.tw/",
  "美國運通": "https://www.americanexpress.com/zh-tw/credit-cards/all-cards/",
};

const CARD_DOWNVOTE_REASONS = [
  { id: 'rate_error', label: '回饋比例有誤', desc: '實際趴數或加碼與卡片不同' },
  { id: 'cap_error', label: '上限 / 條件有誤', desc: '月上限、低消或登錄條件錯誤' },
  { id: 'plan_outdated', label: '權益方案過期', desc: '方案已改制、下架或通路變更' },
  { id: 'other', label: '其他問題', desc: '排除通路或卡片資訊有誤' },
];

interface AICardPreview {
  name: string;
  bank: string;
  imageUrl: string;
  baseRate: number;
  overseasBaseRate: number;
  plans?: string[];
  rewards: Array<{
    storeId: string;
    paymentMethod: string;
    extraRate: number;
    description: string;
    isLoginRequired: boolean;
  }>;
}

export default function DashboardPage() {
  const {
    ownedCardIds,
    toggleCard,
    ownedPaymentMethods,
    togglePaymentMethod,
    customPaymentMethods,
    addCustomPaymentMethod,
    deleteCustomPaymentMethod,
    customCards,
    addNewCard,
    updateCardDetails,
    markCardRewardUpdated,
    deleteCard,
    geminiApiKey,
    setGeminiApiKey,
    aiProvider,
    aiModel,
    aiBaseUrl,
    geminiQuotaExceeded,
    setGeminiQuotaExceeded,
    googleMapsQuotaExceeded,
    cardFeedbackMap,
    setCardFeedback,
    clearCardFeedback,
    cloudCards,
    fetchCloudCards,
  } = useCardStore();
  const router = useRouter();

  useEffect(() => {
    fetchCloudCards();
  }, [fetchCloudCards]);

  // Card feedback UI state
  const [feedbackOpenCardId, setFeedbackOpenCardId] = useState<string | null>(null);
  const [feedbackDetail, setFeedbackDetail] = useState("");
  const [feedbackSearchName, setFeedbackSearchName] = useState("");
  const [isRefreshingCardAI, setIsRefreshingCardAI] = useState(false);
  const [refreshCardMsg, setRefreshCardMsg] = useState<string | null>(null);

  // Manual add state
  const [expandedBank, setExpandedBank] = useState<string | null>(null);
  const [addingBank, setAddingBank] = useState<string | null>(null);
  const [newCardName, setNewCardName] = useState("");
  const [isManualSearchingAI, setIsManualSearchingAI] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [inlineGeminiKey, setInlineGeminiKey] = useState("");
  const [showInlineKeyInput, setShowInlineKeyInput] = useState(false);
  const [newPaymentName, setNewPaymentName] = useState("");

  // AI smart search state
  const [aiQuery, setAiQuery] = useState("");
  const [isAiSearching, setIsAiSearching] = useState(false);
  const [aiPreview, setAiPreview] = useState<AICardPreview | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // 依銀行 AI 列出全部信用卡
  const [bankDiscoveryMap, setBankDiscoveryMap] = useState<
    Record<string, { officialUrl?: string; cards: Array<{ name: string; baseRate: number; overseasBaseRate: number; highlight?: string }> }>
  >({});
  const [discoveringBank, setDiscoveringBank] = useState<string | null>(null);
  const [bankDiscoveryError, setBankDiscoveryError] = useState<string | null>(null);

  const handleDiscoverBankCards = async (bank: string) => {
    setDiscoveringBank(bank);
    setBankDiscoveryError(null);
    try {
      const res = await fetch("/api/search-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bank,
          mode: "list_bank_cards",
          apiKey: geminiApiKey,
          provider: aiProvider,
          model: aiModel || undefined,
          baseUrl: aiBaseUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.isQuotaExceeded || res.status === 429) setGeminiQuotaExceeded(true);
        setBankDiscoveryError(data.error || "查詢銀行信用卡失敗");
        return;
      }
      setBankDiscoveryMap((prev) => ({
        ...prev,
        [bank]: {
          officialUrl: data.officialUrl,
          cards: Array.isArray(data.cards) ? data.cards : [],
        },
      }));
    } catch {
      setBankDiscoveryError("網路錯誤，請稍後再試");
    } finally {
      setDiscoveringBank(null);
    }
  };

  // Section collapse
  const [showAddSection, setShowAddSection] = useState(ownedCardIds.length === 0);

  // Combine cloud/mock cards and custom cards
  const allCards = getMergedCards(cloudCards.length ? cloudCards : mockCards, customCards);
  const trimmedSearch = localSearch.trim().toLowerCase();
  const filteredCards = trimmedSearch
    ? allCards.filter(
      (c) =>
        c.name.toLowerCase().includes(trimmedSearch) ||
        c.bank.toLowerCase().includes(trimmedSearch)
    )
    : [];
  const filteredBanks = trimmedSearch
    ? TAIWAN_BANKS.filter((b) => b.toLowerCase().includes(trimmedSearch))
    : TAIWAN_BANKS;

  const ownedCards = ownedCardIds.map((id) => allCards.find((c) => c.id === id)).filter(Boolean) as (CreditCard & { selectedPlan?: string })[];

  // ── AI 智慧搜尋 ──────────────────────────────────────────────
  const handleAISearch = async () => {
    const q = aiQuery.trim();
    if (!q) return;
    setIsAiSearching(true);
    setAiPreview(null);
    setAiError(null);
    try {
      // 嘗試從查詢中提取銀行名稱
      const guessedBank = TAIWAN_BANKS.find((b) => q.includes(b)) || "不限銀行";
      const res = await fetch("/api/search-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: q,
          bank: guessedBank,
          apiKey: geminiApiKey,
          provider: aiProvider,
          model: aiModel || undefined,
          baseUrl: aiBaseUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.isQuotaExceeded || res.status === 429) setGeminiQuotaExceeded(true);
        setAiError(data.error || "AI 搜尋失敗，請稍後再試");
        return;
      }
      setAiPreview(data);
    } catch {
      setAiError("網路錯誤，請稍後再試");
    } finally {
      setIsAiSearching(false);
    }
  };

  const handleAIConfirmAdd = () => {
    if (!aiPreview) return;
    const id = addNewCard({
      name: aiPreview.name,
      bank: aiPreview.bank,
      imageUrl: aiPreview.imageUrl || "https://images.unsplash.com/photo-1563013544-824eae8a5946?w=400&q=80",
      officialUrl: (aiPreview as { officialUrl?: string }).officialUrl || undefined,
      baseRate: aiPreview.baseRate || 1.0,
      overseasBaseRate: aiPreview.overseasBaseRate || 1.0,
      plans: aiPreview.plans || [],
      rewards: (aiPreview.rewards?.map((r, i) => ({
        ...r,
        id: `r-ai-${Date.now()}-${i}`,
        paymentMethod: r.paymentMethod as PaymentMethod,
      })) || []) as CardReward[],
    });
    setAiPreview(null);
    setAiQuery("");
    router.push(`/dashboard/card/${id}`);
  };

  // ── 手動 Modal AI 搜尋 ────────────────────────────────────────
  const submitAISearchCard = async () => {
    if (!addingBank || !newCardName.trim()) return;
    setIsManualSearchingAI(true);
    try {
      const res = await fetch("/api/search-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: newCardName.trim(),
          bank: addingBank,
          apiKey: geminiApiKey,
          provider: aiProvider,
          model: aiModel || undefined,
          baseUrl: aiBaseUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.isQuotaExceeded || res.status === 429) setGeminiQuotaExceeded(true);
        alert(data.error || "AI 搜尋失敗");
        return;
      }
      const id = addNewCard({
        name: data.name || newCardName.trim(),
        bank: data.bank || addingBank,
        imageUrl: data.imageUrl || "https://images.unsplash.com/photo-1563013544-824eae8a5946?w=400&q=80",
        officialUrl: data.officialUrl || undefined,
        baseRate: data.baseRate || 1.0,
        overseasBaseRate: data.overseasBaseRate || 1.0,
        plans: data.plans || [],
        rewards: Array.isArray(data.rewards)
          ? data.rewards.map((r: Record<string, unknown>, i: number) => ({ ...r, id: `r-ai-${Date.now()}-${i}` }))
          : [],
      });
      setAddingBank(null);
      setNewCardName("");
      router.push(`/dashboard/card/${id}`);
    } catch {
      alert("發生錯誤，請稍後再試。");
    } finally {
      setIsManualSearchingAI(false);
    }
  };

  const submitNewCard = () => {
    if (!addingBank || !newCardName.trim()) return;
    const id = addNewCard({
      name: newCardName.trim(),
      bank: addingBank,
      imageUrl: "https://images.unsplash.com/photo-1563013544-824eae8a5946?w=400&q=80",
      baseRate: 1.0,
      overseasBaseRate: 1.0,
      rewards: [],
    });
    setAddingBank(null);
    setNewCardName("");
    router.push(`/dashboard/card/${id}`);
  };

  return (
    <div className="flex flex-col min-h-screen px-4 pt-8 pb-28 md:pb-12 bg-background max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center mb-6">
        <Link href="/" className="p-2 -ml-2 text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <h1 className="text-2xl font-bold ml-2">我的錢包設定</h1>
      </div>

      {/* 配額警告 */}
      {(geminiQuotaExceeded || googleMapsQuotaExceeded) && (
        <div className="mb-5 p-4 bg-amber-500/15 border-2 border-amber-500/40 rounded-2xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-amber-900 dark:text-amber-200 text-sm">API 金鑰已達調用上限！</h4>
                <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                  {geminiQuotaExceeded ? "Gemini API " : ""}{googleMapsQuotaExceeded ? "Google Maps API " : ""}配額已用盡，請前往「我的」更新金鑰。
                </p>
              </div>
            </div>
            <Link
              href="/profile"
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-colors whitespace-nowrap flex-shrink-0"
            >
              前往更新
            </Link>
          </div>
        </div>
      )}

      {/* ═══ 1. 我的錢包 ═══ */}
      <section className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <Wallet className="w-5 h-5 text-primary" />
            我的錢包
            {ownedCards.length > 0 && (
              <span className="text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded-full font-bold">
                {ownedCards.length} 張
              </span>
            )}
          </h2>
        </div>

        {ownedCards.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 px-4 rounded-2xl border-2 border-dashed border-border bg-muted/20 text-center">
            <CreditCardIcon className="w-10 h-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm font-medium text-muted-foreground">錢包裡還沒有信用卡</p>
            <p className="text-xs text-muted-foreground/70 mt-1">在下方新增您的第一張卡片</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5">
            {ownedCards.map((card) => {
              const feedback = cardFeedbackMap?.[card.id];
              const isFeedbackOpen = feedbackOpenCardId === card.id;
              return (
                <div
                  key={card.id}
                  className="flex flex-col bg-card border border-primary/30 rounded-2xl shadow-sm hover:shadow-md transition-all group"
                >
                  <div className="flex items-center gap-3 p-3">
                    {/* 操作按鈕（靠左放置，手機單手更好按） */}
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (feedback?.type === 'up') {
                            clearCardFeedback(card.id);
                          } else {
                            setCardFeedback(card.id, 'up');
                            setFeedbackOpenCardId(null);
                          }
                        }}
                        className={`p-1.5 rounded-lg transition-colors ${feedback?.type === 'up'
                            ? 'text-emerald-600 bg-emerald-500/10 ring-1 ring-emerald-500/40'
                            : 'text-muted-foreground hover:text-emerald-600 hover:bg-muted'
                          }`}
                        title="資訊準確（讚）"
                      >
                        <ThumbsUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFeedbackDetail(feedback?.detail || '');
                          setFeedbackSearchName(card.name);
                          setRefreshCardMsg(null);
                          setFeedbackOpenCardId(isFeedbackOpen ? null : card.id);
                        }}
                        className={`p-1.5 rounded-lg transition-colors ${feedback?.type === 'down' || isFeedbackOpen
                            ? 'text-destructive bg-destructive/10 ring-1 ring-destructive/40'
                            : 'text-muted-foreground hover:text-destructive hover:bg-muted'
                          }`}
                        title="回饋有誤（倒讚並反饋）"
                      >
                        <ThumbsDown className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => router.push(`/dashboard/card/${card.id}`)}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                        title="編輯回饋設定"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => toggleCard(card.id)}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                        title="從錢包移除"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* 卡片資訊 */}
                    <div
                      className="flex-1 min-w-0 cursor-pointer"
                      onClick={() => router.push(`/dashboard/card/${card.id}`)}
                    >
                      <p className="font-bold text-sm truncate">{card.name}</p>
                      <p className="text-[11px] text-muted-foreground">{card.bank} · 一般 {card.baseRate}%</p>
                      {feedback && (
                        <p className={`text-[10px] font-bold mt-0.5 ${feedback.type === 'up' ? 'text-emerald-600' : 'text-destructive'}`}>
                          {feedback.type === 'up'
                            ? '✓ 已評價：資訊準確'
                            : `⚠ 已回報：${feedback.reason || '有誤'}${feedback.detail ? `（${feedback.detail}）` : ''}`}
                        </p>
                      )}
                    </div>

                    {/* 卡片圖片 */}
                    <div
                      className="w-14 h-9 rounded-lg bg-muted overflow-hidden flex-shrink-0 shadow-sm cursor-pointer"
                      onClick={() => router.push(`/dashboard/card/${card.id}`)}
                    >
                      <CardAvatar bank={card.bank} name={card.name} imageUrl={card.imageUrl} className="text-xs" />
                    </div>
                  </div>

                  {/* 信用卡倒讚原因選擇器 */}
                  {isFeedbackOpen && (
                    <div className="mx-3 mb-3 p-3 rounded-xl bg-destructive/5 border border-destructive/20 space-y-2.5 animate-in fade-in zoom-in-95 duration-150">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-destructive flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5" />
                          回報「{card.name}」的問題：
                        </span>
                        <div className="flex items-center gap-2">
                          {feedback && (
                            <button
                              type="button"
                              onClick={() => {
                                clearCardFeedback(card.id);
                                setFeedbackOpenCardId(null);
                              }}
                              className="text-[11px] text-muted-foreground hover:text-foreground underline"
                            >
                              清除評價
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setFeedbackOpenCardId(null)}
                            className="text-muted-foreground hover:text-foreground text-xs p-0.5"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={feedbackDetail}
                        onChange={(e) => setFeedbackDetail(e.target.value)}
                        placeholder="補充說明（選填，例如：7-11 實際只有 2%）"
                        className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-destructive/30"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        {CARD_DOWNVOTE_REASONS.map((r) => {
                          const selected = feedback?.type === 'down' && feedback?.reason === r.label;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                setCardFeedback(card.id, 'down', r.label, feedbackDetail.trim() || undefined);
                                setFeedbackOpenCardId(null);
                                setFeedbackDetail("");
                              }}
                              className={`text-left p-2 rounded-lg border text-xs transition-all flex flex-col ${selected
                                  ? 'border-destructive bg-destructive/15 text-destructive font-bold'
                                  : 'border-border bg-background hover:bg-muted/60'
                                }`}
                            >
                              <span className="font-bold">{r.label}</span>
                              <span className="text-[10px] text-muted-foreground mt-0.5">{r.desc}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* 查證當下最新回饋（含當下年/月/日） */}
                      {(() => {
                        const now = new Date();
                        const y = now.getFullYear();
                        const m = now.getMonth() + 1;
                        const d = now.getDate();
                        const dateStamp = `${y}年${m}月${d}日`;
                        const targetName = feedbackSearchName.trim() || card.name;
                        const googleQuery = `${card.bank} ${targetName} ${dateStamp} 信用卡 回饋`;
                        const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(googleQuery)}`;

                        const handleAIRefreshCard = async () => {
                          setIsRefreshingCardAI(true);
                          setRefreshCardMsg(null);
                          try {
                            const res = await fetch("/api/search-card", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                query: targetName,
                                bank: card.bank,
                                apiKey: geminiApiKey,
                                provider: aiProvider,
                                model: aiModel || undefined,
                                baseUrl: aiBaseUrl || undefined,
                                searchDate: dateStamp,
                              }),
                            });
                            const data = await res.json();
                            if (!res.ok) {
                              if (data.isQuotaExceeded || res.status === 429) setGeminiQuotaExceeded(true);
                              setRefreshCardMsg(`⚠️ ${data.error || "AI 查詢失敗"}`);
                              return;
                            }
                            updateCardDetails(card.id, {
                              baseRate: typeof data.baseRate === "number" ? data.baseRate : card.baseRate,
                              overseasBaseRate: typeof data.overseasBaseRate === "number" ? data.overseasBaseRate : card.overseasBaseRate,
                              rewards: Array.isArray(data.rewards) && data.rewards.length > 0
                                ? data.rewards.map((r: Record<string, unknown>, i: number) => ({
                                  ...r,
                                  id: `r-ai-${Date.now()}-${i}`,
                                }))
                                : card.rewards,
                            });
                            markCardRewardUpdated(card.id, "ai");
                            setRefreshCardMsg(`✓ 已依 ${dateStamp} 最新資訊更新此卡回饋（舊評價已自動淡化提醒）`);
                          } catch {
                            setRefreshCardMsg("⚠️ 網路錯誤，請稍後再試");
                          } finally {
                            setIsRefreshingCardAI(false);
                          }
                        };

                        return (
                          <div className="pt-2 border-t border-destructive/20 space-y-2">
                            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                              <span className="font-bold text-foreground">查證最新回饋</span>
                              <span>基準日：{dateStamp}</span>
                            </div>
                            <input
                              type="text"
                              value={feedbackSearchName}
                              onChange={(e) => setFeedbackSearchName(e.target.value)}
                              placeholder="輸入要查證的信用卡名稱"
                              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                            />
                            <div className="flex flex-wrap gap-1.5">
                              <a
                                href={
                                  card.officialUrl ||
                                  `https://www.google.com/search?q=${encodeURIComponent(`${card.bank} ${targetName} 官網 信用卡 回饋`)}`
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-background border border-border text-xs font-bold hover:bg-muted transition-colors"
                              >
                                <ExternalLink className="w-3.5 h-3.5 text-primary" />
                                {card.officialUrl ? "銀行官網" : "搜銀行官網"}
                              </a>
                              <a
                                href={googleUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-background border border-border text-xs font-bold hover:bg-muted transition-colors"
                              >
                                <Search className="w-3.5 h-3.5 text-primary" />
                                Google 搜最新回饋
                                <ExternalLink className="w-3 h-3 text-muted-foreground" />
                              </a>
                              {geminiApiKey && !geminiQuotaExceeded && (
                                <button
                                  type="button"
                                  onClick={handleAIRefreshCard}
                                  disabled={isRefreshingCardAI}
                                  className="flex-1 min-w-[140px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-indigo-500 text-white text-xs font-bold hover:bg-indigo-600 disabled:opacity-50 transition-colors"
                                >
                                  {isRefreshingCardAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                  {isRefreshingCardAI ? "AI 查證中..." : "AI 重查並更新"}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => router.push(`/dashboard/card/${card.id}`)}
                                className="py-2 px-2.5 rounded-lg bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20 transition-colors"
                              >
                                手動修改
                              </button>
                            </div>
                            {refreshCardMsg && (
                              <p className={`text-[11px] font-bold ${refreshCardMsg.startsWith("✓") ? "text-emerald-600" : "text-destructive"}`}>
                                {refreshCardMsg}
                              </p>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* 方案選擇與權益比較（若卡片有 plans，如台新Richart、國泰CUBE）*/}
                  {card.plans && card.plans.length > 0 && (
                    <div className="px-3 pb-3 -mt-1 border-t border-border/40 pt-2 bg-muted/10 rounded-b-2xl">
                      <CardPlanComparison card={card} compact={true} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        )}
      </section>

      {/* ═══ 2. 新增信用卡 ═══ */}
      <section className="mb-6">
        <button
          onClick={() => setShowAddSection(!showAddSection)}
          className="w-full flex items-center justify-between p-4 bg-card border border-border rounded-2xl shadow-sm hover:bg-muted/30 transition-colors mb-1"
        >
          <div className="flex items-center gap-2 font-bold text-lg">
            <Plus className="w-5 h-5 text-primary" />
            新增信用卡
          </div>
          {showAddSection ? (
            <ChevronUp className="w-5 h-5 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-5 h-5 text-muted-foreground" />
          )}
        </button>

        {showAddSection && (
          <div className="animate-in fade-in slide-in-from-top-2 duration-200 space-y-4 pt-2">

            {/* ── AI 智慧搜尋（有 API Key 才顯示）── */}
            {geminiApiKey && !geminiQuotaExceeded && (
              <div className="bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-blue-500/10 border border-indigo-500/30 rounded-2xl p-5">
                <div className="flex items-center gap-2 mb-1">
                  <Sparkles className="w-4 h-4 text-indigo-500" />
                  <h3 className="font-bold text-sm text-indigo-700 dark:text-indigo-300">AI 智慧搜尋</h3>
                </div>
                <p className="text-xs text-muted-foreground mb-3">
                  輸入信用卡關鍵字，AI 自動查詢回饋方案並整理成可新增的卡片資訊
                </p>

                <div className="flex gap-2 mb-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <input
                      type="text"
                      value={aiQuery}
                      onChange={(e) => { setAiQuery(e.target.value); setAiPreview(null); setAiError(null); }}
                      onKeyDown={(e) => e.key === "Enter" && handleAISearch()}
                      placeholder="例如：國泰CUBE卡、台新@GoGo、富邦J卡..."
                      className="w-full h-11 pl-9 pr-4 rounded-xl border border-indigo-500/30 bg-background/80 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>
                  <button
                    onClick={handleAISearch}
                    disabled={!aiQuery.trim() || isAiSearching}
                    className="h-11 px-4 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-bold text-sm hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center gap-1.5 flex-shrink-0 shadow-sm"
                  >
                    {isAiSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {isAiSearching ? "搜尋中..." : "搜尋"}
                  </button>
                </div>

                {/* 搜尋錯誤 */}
                {aiError && (
                  <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-xl text-xs text-destructive font-medium">
                    ⚠️ {aiError}
                  </div>
                )}

                {/* AI 找到的卡片預覽 */}
                {aiPreview && (
                  <div className="mt-3 bg-background border border-indigo-500/30 rounded-xl overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
                    <div className="p-3 bg-indigo-500/10 border-b border-indigo-500/20 flex items-center gap-2">
                      <Check className="w-4 h-4 text-indigo-600" />
                      <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">AI 找到以下卡片資訊，確認後新增至錢包</span>
                    </div>
                    <div className="p-4">
                      {/* 卡片基本資訊 */}
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-16 h-10 rounded-lg bg-muted overflow-hidden flex-shrink-0 shadow-sm">
                          <img src={aiPreview.imageUrl} alt={aiPreview.name} className="object-cover w-full h-full" />
                        </div>
                        <div>
                          <p className="font-bold text-sm">{aiPreview.name}</p>
                          <p className="text-xs text-muted-foreground">{aiPreview.bank}</p>
                        </div>
                      </div>

                      {/* 回饋摘要 */}
                      <div className="grid grid-cols-2 gap-2 mb-3">
                        <div className="p-2 bg-muted/40 rounded-lg text-center">
                          <p className="text-[10px] text-muted-foreground">國內基本回饋</p>
                          <p className="font-bold text-base text-primary">{aiPreview.baseRate}%</p>
                        </div>
                        <div className="p-2 bg-muted/40 rounded-lg text-center">
                          <p className="text-[10px] text-muted-foreground">海外基本回饋</p>
                          <p className="font-bold text-base text-blue-600">{aiPreview.overseasBaseRate}%</p>
                        </div>
                      </div>

                      {/* 回饋方案列表 */}
                      {aiPreview.rewards?.length > 0 && (
                        <div className="space-y-1.5 mb-3">
                          <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">回饋方案</p>
                          {aiPreview.rewards.slice(0, 3).map((r, i) => (
                            <div key={i} className="flex items-center gap-2 text-xs p-2 bg-muted/30 rounded-lg">
                              <span className="font-bold text-emerald-600 flex-shrink-0">+{r.extraRate}%</span>
                              <span className="text-muted-foreground truncate">{r.description}</span>
                            </div>
                          ))}
                          {aiPreview.rewards.length > 3 && (
                            <p className="text-[11px] text-muted-foreground text-center">…還有 {aiPreview.rewards.length - 3} 項回饋（新增後可查看）</p>
                          )}
                        </div>
                      )}

                      <div className="flex gap-2">
                        <button
                          onClick={() => { setAiPreview(null); setAiQuery(""); }}
                          className="flex-1 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted transition-colors"
                        >
                          取消
                        </button>
                        <button
                          onClick={handleAIConfirmAdd}
                          className="flex-1 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-sm font-bold hover:opacity-90 transition-opacity shadow-sm"
                        >
                          ✓ 新增至我的錢包
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 提示：沒設定 API key */}
            {(!geminiApiKey || geminiQuotaExceeded) && (
              <div className="p-3.5 bg-indigo-500/5 border border-dashed border-indigo-500/30 rounded-xl text-xs space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Sparkles className="w-4 h-4 flex-shrink-0 text-indigo-500" />
                    <span>
                      {geminiQuotaExceeded
                        ? "Gemini API 配額已達上限，請更換新的金鑰以繼續使用 AI 搜尋。"
                        : "設定 Gemini API 金鑰後，輸入任何卡名即可讓 AI 自動搜尋回饋並新增。"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => setShowInlineKeyInput(!showInlineKeyInput)}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-500 text-white font-bold hover:bg-indigo-600 transition-colors flex items-center gap-1"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      立即填入
                    </button>
                    <Link href="/profile" className="text-primary font-bold whitespace-nowrap hover:underline">
                      設定頁 →
                    </Link>
                  </div>
                </div>
                {showInlineKeyInput && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={inlineGeminiKey}
                        onChange={(e) => setInlineGeminiKey(e.target.value)}
                        placeholder="貼上 Gemini API Key (AIza...)"
                        className="flex-1 h-9 px-3 rounded-lg border border-border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                      />
                      <button
                        onClick={() => {
                          if (!inlineGeminiKey.trim()) return;
                          setGeminiApiKey(inlineGeminiKey.trim());
                          setInlineGeminiKey("");
                          setShowInlineKeyInput(false);
                        }}
                        disabled={!inlineGeminiKey.trim()}
                        className="px-3 h-9 rounded-lg bg-primary text-primary-foreground font-bold text-xs disabled:opacity-50"
                      >
                        儲存
                      </button>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      用途：讓 AI 自動查詢新卡回饋並填寫（存在您自己的手機，不填也能手動新增或用 Google 搜尋）。
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* ── 快速搜尋內建卡片 / 銀行 ── */}
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder={`搜尋銀行或信用卡（目前內建 ${TAIWAN_BANKS.length - 1} 家銀行、${allCards.length} 張卡）`}
                className="w-full h-11 pl-10 pr-9 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              {localSearch && (
                <button
                  onClick={() => setLocalSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {trimmedSearch && (
              <div className="space-y-2 p-3 bg-muted/20 border border-border rounded-2xl">
                <p className="text-xs font-bold text-muted-foreground">
                  搜尋「{localSearch.trim()}」找到 {filteredCards.length} 張卡片
                </p>
                {filteredCards.length > 0 ? (
                  <div className="space-y-2">
                    {filteredCards.map((card) => {
                      const isOwned = ownedCardIds.includes(card.id);
                      return (
                        <div
                          key={card.id}
                          className={`flex items-center p-3 border rounded-xl transition-all ${isOwned ? "border-primary bg-primary/5 shadow-sm" : "border-border bg-card hover:bg-muted/30"
                            }`}
                        >
                          <button
                            onClick={() => toggleCard(card.id)}
                            className="mr-2.5 flex-shrink-0 p-1.5 rounded-full hover:bg-black/5 transition-colors"
                            aria-label={isOwned ? `移除 ${card.name}` : `選取 ${card.name}`}
                          >
                            {isOwned ? (
                              <CheckCircle2 className="w-6 h-6 text-primary" />
                            ) : (
                              <div className="w-6 h-6 rounded-full border-2 border-muted-foreground/30" />
                            )}
                          </button>
                          <div
                            className="w-12 h-8 rounded-md bg-muted overflow-hidden flex-shrink-0 shadow-sm cursor-pointer"
                            onClick={() => router.push(`/dashboard/card/${card.id}`)}
                          >
                            <CardAvatar bank={card.bank} name={card.name} imageUrl={card.imageUrl} className="text-xs" />
                          </div>
                          <div
                            className="ml-3 flex-1 cursor-pointer min-w-0"
                            onClick={() => router.push(`/dashboard/card/${card.id}`)}
                          >
                            <h3 className="font-bold text-foreground text-sm truncate">{card.name}</h3>
                            <p className="text-[11px] text-muted-foreground">{card.bank}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-3 space-y-2">
                    <p className="text-xs text-muted-foreground">找不到符合的內建卡片</p>
                    {geminiApiKey && !geminiQuotaExceeded ? (
                      <button
                        onClick={() => {
                          setAiQuery(localSearch.trim());
                          setAiPreview(null);
                          setAiError(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500 text-white text-xs font-bold hover:bg-indigo-600"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        帶入上方 AI 搜尋「{localSearch.trim()}」
                      </button>
                    ) : (
                      <button
                        onClick={() => setShowInlineKeyInput(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-500/20"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        設定 Gemini API Key 讓 AI 幫你找這張卡
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 分隔線 */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground font-medium">或依銀行手動選擇</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            {/* ── 銀行手風琴 ── */}
            <div className="grid grid-cols-1 gap-2.5">
              {filteredBanks.map((bank) => {
                const bankCards = allCards.filter((c) => c.bank === bank);

                const isExpanded = expandedBank === bank;
                const ownedInBank = bankCards.filter((c) => ownedCardIds.includes(c.id)).length;

                return (
                  <div key={bank} className="border border-border rounded-2xl overflow-hidden bg-card shadow-sm">
                    <button
                      onClick={() => setExpandedBank(isExpanded ? null : bank)}
                      className={`w-full flex items-center justify-between p-4 hover:bg-muted/50 transition-colors ${isExpanded ? "bg-muted/30" : "bg-card"}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                          {bank.substring(0, 1)}
                        </div>
                        <span className="font-bold text-[15px]">{bank}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {ownedInBank > 0 && (
                          <span className="text-[10px] bg-primary text-primary-foreground px-2 py-0.5 rounded-full font-bold">
                            已選 {ownedInBank} 張
                          </span>
                        )}
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-muted-foreground" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="p-4 bg-background border-t border-border space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                        {/* 銀行官網與全卡搜尋快捷列 */}
                        <div className="flex flex-wrap gap-2 pb-2 border-b border-border/60">
                          {BANK_OFFICIAL_CARD_URLS[bank] && (
                            <a
                              href={BANK_OFFICIAL_CARD_URLS[bank]}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/15 text-xs font-bold transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              {bank} 官網信用卡總覽
                            </a>
                          )}
                          <a
                            href={`https://www.google.com/search?q=${encodeURIComponent(`${bank} 所有信用卡 官網 回饋`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-bold text-foreground transition-colors"
                          >
                            <Search className="w-3.5 h-3.5 text-primary" />
                            Google 搜該行全部信用卡
                          </a>
                          {geminiApiKey && !geminiQuotaExceeded && bank !== "自訂銀行" && (
                            <button
                              type="button"
                              onClick={() => handleDiscoverBankCards(bank)}
                              disabled={discoveringBank === bank}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-bold disabled:opacity-50 transition-colors"
                            >
                              {discoveringBank === bank ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5" />
                              )}
                              {discoveringBank === bank ? "搜尋官網中..." : "AI 列出該行全部信用卡"}
                            </button>
                          )}
                        </div>

                        {bankDiscoveryError && discoveringBank === null && (
                          <p className="text-xs text-destructive font-medium">{bankDiscoveryError}</p>
                        )}

                        {bankDiscoveryMap[bank]?.cards?.length > 0 && (
                          <div className="p-3 rounded-xl bg-indigo-500/5 border border-indigo-500/25 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                                AI 官網搜尋結果（點擊即可加入錢包）
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              {bankDiscoveryMap[bank].cards.map((dc, idx) => {
                                const alreadyExists = allCards.some((c) => c.name === dc.name);
                                return (
                                  <div
                                    key={`${dc.name}-${idx}`}
                                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-background border border-border/70 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <p className="font-bold text-foreground truncate">{dc.name}</p>
                                      {dc.highlight && (
                                        <p className="text-[11px] text-muted-foreground truncate">{dc.highlight}</p>
                                      )}
                                    </div>
                                    {alreadyExists ? (
                                      <span className="text-[10px] font-bold text-emerald-600 px-2 py-0.5 bg-emerald-500/10 rounded-full flex-shrink-0">
                                        已存在清單
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          addNewCard({
                                            name: dc.name,
                                            bank,
                                            imageUrl: "",
                                            officialUrl: bankDiscoveryMap[bank].officialUrl || BANK_OFFICIAL_CARD_URLS[bank],
                                            baseRate: dc.baseRate || 1.0,
                                            overseasBaseRate: dc.overseasBaseRate || 1.5,
                                            rewards: [],
                                          });
                                        }}
                                        className="flex-shrink-0 px-2.5 py-1 rounded-lg bg-primary text-primary-foreground font-bold text-[11px] hover:opacity-90"
                                      >
                                        + 加入
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {bankCards.length > 0 ? (
                          bankCards.map((card) => {
                            const isOwned = ownedCardIds.includes(card.id);
                            return (
                              <div
                                key={card.id}
                                className={`relative flex items-center p-3 border rounded-xl transition-all ${isOwned ? "border-primary bg-primary/5 shadow-sm" : "border-border bg-card hover:bg-muted/30"
                                  }`}
                              >
                                <button
                                  onClick={() => toggleCard(card.id)}
                                  className="mr-2.5 flex-shrink-0 p-1.5 rounded-full hover:bg-black/5 transition-colors"
                                  aria-label={isOwned ? `移除 ${card.name}` : `選取 ${card.name}`}
                                >
                                  {isOwned ? (
                                    <CheckCircle2 className="w-6 h-6 text-primary" />
                                  ) : (
                                    <div className="w-6 h-6 rounded-full border-2 border-muted-foreground/30" />
                                  )}
                                </button>
                                <div
                                  className="w-14 h-9 rounded-md bg-muted overflow-hidden flex-shrink-0 shadow-sm cursor-pointer"
                                  onClick={() => router.push(`/dashboard/card/${card.id}`)}
                                >
                                  <CardAvatar bank={card.bank} name={card.name} imageUrl={card.imageUrl} className="text-xs" />
                                </div>
                                <div
                                  className="ml-3 flex-1 cursor-pointer min-w-0"
                                  onClick={() => router.push(`/dashboard/card/${card.id}`)}
                                >
                                  <h3 className="font-bold text-foreground text-sm truncate">{card.name}</h3>
                                  <p className="text-[11px] text-muted-foreground">點擊編輯回饋</p>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-center py-4 px-2 bg-muted/20 rounded-xl border border-dashed border-border">
                            <p className="text-sm text-muted-foreground mb-1">系統目前無此銀行卡片資料</p>
                            <p className="text-xs text-muted-foreground">可直接手動建立您的信用卡</p>
                          </div>
                        )}
                        <button
                          onClick={() => { setAddingBank(bank); setNewCardName(""); }}
                          className="w-full py-3 mt-1 border-2 border-dashed border-primary/40 text-primary rounded-xl text-sm font-bold hover:bg-primary/5 transition-colors"
                        >
                          + 新增 {bank} 信用卡
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* ═══ 3. 行動支付 ═══ */}
      <section className="mb-6">
        <h2 className="font-bold text-lg mb-3 flex items-center gap-2">
          <Smartphone className="w-5 h-5 text-primary" />
          行動支付
        </h2>
        <div className="grid grid-cols-2 gap-3 mb-3">
          {[...mobilePayments, ...(customPaymentMethods || [])].map((method) => {
            const isOwned = ownedPaymentMethods.includes(method.id);
            const isCustom = String(method.id).startsWith('custom_pay_');
            return (
              <div
                key={method.id}
                className={`flex items-center justify-between p-3 border rounded-xl transition-all shadow-sm ${isOwned ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted/50"
                  }`}
              >
                <button
                  type="button"
                  onClick={() => togglePaymentMethod(method.id)}
                  className="flex items-center gap-2 flex-1 min-w-0 text-left"
                >
                  {isOwned ? (
                    <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0" />
                  ) : (
                    <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30 flex-shrink-0" />
                  )}
                  <span className="font-medium text-sm truncate">{method.name}</span>
                </button>
                {isCustom && (
                  <button
                    type="button"
                    onClick={() => deleteCustomPaymentMethod(method.id)}
                    className="ml-1.5 p-1 text-muted-foreground hover:text-destructive rounded-md"
                    title="刪除自訂行動支付"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* 新增自訂行動支付 */}
        <div className="flex gap-2">
          <input
            type="text"
            value={newPaymentName}
            onChange={(e) => setNewPaymentName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && newPaymentName.trim()) {
                addCustomPaymentMethod(newPaymentName);
                setNewPaymentName("");
              }
            }}
            placeholder="新增其他行動支付（如：OPEN錢包、中油Pay）"
            className="flex-1 h-10 px-3 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          <button
            type="button"
            onClick={() => {
              if (!newPaymentName.trim()) return;
              addCustomPaymentMethod(newPaymentName);
              setNewPaymentName("");
            }}
            disabled={!newPaymentName.trim()}
            className="h-10 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-bold disabled:opacity-50 flex items-center gap-1 flex-shrink-0"
          >
            <Plus className="w-4 h-4" />
            新增
          </button>
        </div>
      </section>

      {/* ═══ 4. API 設定快捷入口 ═══ */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm">Gemini 與 Google Maps API 金鑰</h3>
            <p className="text-xs text-muted-foreground mt-1">API 金鑰與語系設定請至「我的」頁面管理。</p>
          </div>
          <Link
            href="/profile"
            className="flex items-center gap-1 px-3 py-2 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold rounded-xl transition-colors whitespace-nowrap ml-3"
          >
            前往設定 <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* ═══ 新增卡片 Modal ═══ */}
      {addingBank && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-background w-full max-w-sm rounded-2xl p-6 shadow-xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg">新增 {addingBank} 信用卡</h3>
              <button onClick={() => setAddingBank(null)} className="p-1 rounded-full hover:bg-muted text-muted-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-muted-foreground mb-4">輸入信用卡名稱，以便後續設定回饋。</p>
            <input
              type="text"
              value={newCardName}
              onChange={(e) => setNewCardName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitAISearchCard()}
              placeholder="例如：玫瑰Giving卡"
              autoFocus
              className="w-full h-12 px-4 rounded-xl border border-border bg-card shadow-sm mb-5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <div className="flex flex-col gap-3">
              {geminiApiKey && !geminiQuotaExceeded ? (
                <button
                  onClick={submitAISearchCard}
                  disabled={!newCardName.trim() || isManualSearchingAI}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-bold hover:opacity-90 transition-opacity disabled:opacity-50 shadow-sm"
                >
                  {isManualSearchingAI ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                  {isManualSearchingAI ? "AI 搜尋中..." : "使用 AI 自動填寫回饋資訊"}
                </button>
              ) : (
                <Link
                  href="/profile"
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-indigo-500/40 bg-indigo-500/5 text-indigo-600 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-500/10 transition-colors"
                >
                  <KeyRound className="w-4 h-4" />
                  設定 Gemini API Key 以啟用 AI 自動新增 →
                </Link>
              )}
              <div className="flex gap-3">
                <button
                  onClick={() => setAddingBank(null)}
                  disabled={isManualSearchingAI}
                  className="flex-1 py-3 rounded-xl border border-border font-medium hover:bg-muted transition-colors disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  onClick={submitNewCard}
                  disabled={!newCardName.trim() || isManualSearchingAI}
                  className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  手動建立
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { PaymentMethod, CreditCard, CardReward, MobilePayment, mockCards } from '@/data/mockData';
import { createClient } from '@/lib/supabase/client';
import {
  syncFeedbackToSupabase,
  trackUsageEvent,
  fetchCloudCardsConfig,
  fetchCloudFeedbackStats,
  fetchStorePaymentSubmissions,
  fetchUserPointsSummary,
  CloudFeedbackSummary,
  StoreCashAlert,
  StorePaymentSubmission,
  PointsLedgerEntry,
} from '@/lib/supabase/sync';
import {
  SyncableSettings,
  extractSyncableSettings,
  fetchCloudUserSettings,
  upsertCloudUserSettings,
} from '@/lib/supabase/settingsSync';
import type { AiProviderId } from '@/lib/aiProviders';

export interface AuthUser {
  id: string;
  email: string | null;
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface CustomCard extends CreditCard {
  selectedPlan?: string;
  accountLevel?: 'level1' | 'level2'; // 帳戶扣繳等級 (例如台新 Richart Level 1 vs Level 2)
}

interface LocationHistory {
  lat: number;
  lng: number;
  timestamp: number;
}

export interface ExploredStore {
  id: string;
  name: string;
  category: string;
  exploredAt: number;
}

export interface StoreFeedback {
  type: 'up' | 'down';
  reason?: string; // 如：'不可用信用卡' | '沒有回饋' | '系統失誤' | '其他原因'
  detail?: string;
  createdAt: number;
}

export interface CardFeedback {
  type: 'up' | 'down';
  reason?: string; // 如：'回饋比例有誤' | '上限/條件有誤' | '權益方案過期' | '其他問題'
  detail?: string;
  createdAt: number;
}

interface CardStore {
  ownedCardIds: string[];
  ownedPaymentMethods: PaymentMethod[];
  customPaymentMethods: MobilePayment[];
  customCards: Record<string, CustomCard>;
  locationHistory: LocationHistory[];
  currentLocation: { lat: number; lng: number } | null;
  geminiApiKey: string | null;
  aiProvider: AiProviderId;
  aiModel: string;
  aiBaseUrl: string;
  googleMapsApiKey: string | null;
  userNationality: string;
  geminiQuotaExceeded: boolean;
  googleMapsQuotaExceeded: boolean;
  exploredStores: ExploredStore[];
  pendingStoreId: string | null;
  strategyMode: 'amount' | 'uncapped' | 'max_rate';
  spendAmount: number;
  showFeedbackUI: boolean; // 是否顯示店家與支付評價/回報介面
  searchRadius: number; // 搜尋周圍半徑（公尺）
  searchResultLimit: number; // 顯示最近店家數量
  manualFloor: number | null; // 手動指定樓層（null 表示自動依 GPS 高程推算）

  // 聯盟行銷與推廣卡片 (Supabase 雲端動態同步)
  cloudCards: CreditCard[];
  cardUpdatedAtMap: Record<string, { updatedAt: number; source: 'ai' | 'cloud' | 'manual' }>;
  markCardRewardUpdated: (cardId: string, source: 'ai' | 'cloud' | 'manual') => void;
  fetchCloudCards: () => Promise<void>;
  cloudFeedbackByTarget: Record<string, CloudFeedbackSummary>;
  storeCashAlerts: Record<string, StoreCashAlert>;
  fetchCloudFeedback: () => Promise<void>;
  promotedCards: CreditCard[];
  paymentAffiliates: Record<string, unknown>[];
  isPromotedLoading: boolean;
  fetchPromotedCards: () => Promise<void>;

  // 使用次數與反饋統計
  pageViewCount: number; // 累計瀏覽次數
  usageCount: number;    // 累計使用次數 (精算、模式切換、店家搜尋)
  feedbackMap: Record<string, StoreFeedback>; // 店家反饋 (讚/倒讚與原因)
  cardFeedbackMap: Record<string, CardFeedback>; // 信用卡反饋 (讚/倒讚與原因)

  // 帳號登入與跨平台設定同步 (選用登入)
  authUser: AuthUser | null;

  // 店家支付方式社群修訂 & 積分系統
  storeSubmissions: Record<string, StorePaymentSubmission[]>;
  userPoints: number;
  pointsLedger: PointsLedgerEntry[];
  fetchStoreSubmissions: () => Promise<void>;
  fetchUserPoints: () => Promise<void>;
  syncStatus: SyncStatus;
  lastSyncedAt: number | null;
  syncError: string | null;
  settingsUpdatedAt: number;
  setAuthUser: (user: AuthUser | null) => void;
  setSyncState: (patch: Partial<Pick<CardStore, 'syncStatus' | 'lastSyncedAt' | 'syncError'>>) => void;
  bumpSettingsUpdatedAt: () => void;
  applyCloudSettings: (settings: Partial<SyncableSettings>, updatedAt: number) => void;
  syncWithCloud: (mode?: 'auto' | 'push' | 'pull') => Promise<void>;

  recordPageView: () => void;
  recordUsage: () => void;
  setStoreFeedback: (storeId: string, type: 'up' | 'down', reason?: string, detail?: string, storeName?: string) => void;
  clearStoreFeedback: (storeId: string) => void;
  setCardFeedback: (cardId: string, type: 'up' | 'down', reason?: string, detail?: string) => void;
  clearCardFeedback: (cardId: string) => void;

  toggleCard: (cardId: string) => void;
  togglePaymentMethod: (methodId: PaymentMethod) => void;
  addCustomPaymentMethod: (name: string) => string;
  deleteCustomPaymentMethod: (methodId: PaymentMethod) => void;
  addLocation: (lat: number, lng: number) => void;
  setCurrentLocation: (lat: number, lng: number) => void;
  setGeminiApiKey: (key: string | null) => void;
  setAiProvider: (provider: AiProviderId) => void;
  setAiModel: (model: string) => void;
  setAiBaseUrl: (url: string) => void;
  setGoogleMapsApiKey: (key: string | null) => void;
  setUserNationality: (nationality: string) => void;
  setGeminiQuotaExceeded: (exceeded: boolean) => void;
  setGoogleMapsQuotaExceeded: (exceeded: boolean) => void;
  markStoreExplored: (store: Omit<ExploredStore, 'exploredAt'>) => void;
  clearExploredStores: () => void;
  setPendingStoreId: (id: string | null) => void;
  setStrategyMode: (mode: 'amount' | 'uncapped' | 'max_rate') => void;
  setSpendAmount: (amount: number) => void;
  setShowFeedbackUI: (visible: boolean) => void;
  setSearchRadius: (radius: number) => void;
  setSearchResultLimit: (limit: number) => void;
  setManualFloor: (floor: number | null) => void;

  // Customization actions
  updateCardDetails: (cardId: string, updates: Partial<CustomCard>) => void;
  updateCardBaseRates: (cardId: string, baseRate: number, overseasBaseRate: number) => void;
  updateCardReward: (cardId: string, rewardId: string, updates: Partial<CardReward>) => void;
  addCardReward: (cardId: string, reward: CardReward) => void;
  deleteCardReward: (cardId: string, rewardId: string) => void;
  updateCardPlan: (cardId: string, plan: string) => void;
  updateCardAccountLevel: (cardId: string, level: 'level1' | 'level2') => void;
  getCardData: (cardId: string) => CustomCard | undefined;

  addNewCard: (card: Omit<CustomCard, 'id'>) => string;
  deleteCard: (cardId: string) => void;
}

export const useCardStore = create<CardStore>()(
  persist(
    (set, get) => ({
      ownedCardIds: [],
      ownedPaymentMethods: ['physical'],
      customPaymentMethods: [],
      customCards: {},
      locationHistory: [],
      currentLocation: null,
      geminiApiKey: null,
      aiProvider: 'gemini',
      aiModel: '',
      aiBaseUrl: '',
      googleMapsApiKey: null,
      userNationality: 'zh-TW',
      geminiQuotaExceeded: false,
      googleMapsQuotaExceeded: false,
      exploredStores: [],
      pendingStoreId: null,
      strategyMode: 'amount',
      spendAmount: 500,
      showFeedbackUI: true,
      searchRadius: 500,
      searchResultLimit: 5,
      manualFloor: null,

      feedbackMap: {},
      cardFeedbackMap: {},
      pageViewCount: 1,
      usageCount: 0,

      authUser: null,
      syncStatus: 'idle',
      lastSyncedAt: null,
      syncError: null,
      settingsUpdatedAt: 0,

      storeSubmissions: {},
      userPoints: 0,
      pointsLedger: [],

      fetchStoreSubmissions: async () => {
        const userId = get().authUser?.id ?? null;
        const grouped = await fetchStorePaymentSubmissions(userId);
        set({ storeSubmissions: grouped });
      },

      fetchUserPoints: async () => {
        const userId = get().authUser?.id;
        if (!userId) {
          set({ userPoints: 0, pointsLedger: [] });
          return;
        }
        const { totalPoints, ledger } = await fetchUserPointsSummary(userId);
        set({ userPoints: totalPoints, pointsLedger: ledger });
      },

      setAuthUser: (user) => set((state) => ({
        authUser: user,
        ...(user ? {} : { syncStatus: 'idle', syncError: null, userPoints: 0, pointsLedger: [] }),
        // 若剛登出，保留本機設定即可
        ...(user && state.authUser?.id !== user.id ? { syncStatus: 'idle', syncError: null } : {}),
      })),

      setSyncState: (patch) => set(patch),

      bumpSettingsUpdatedAt: () => set({ settingsUpdatedAt: Date.now() }),

      applyCloudSettings: (settings, updatedAt) => set((state) => ({
        ownedCardIds: Array.isArray(settings.ownedCardIds) ? settings.ownedCardIds : state.ownedCardIds,
        ownedPaymentMethods: Array.isArray(settings.ownedPaymentMethods)
          ? settings.ownedPaymentMethods
          : state.ownedPaymentMethods,
        customPaymentMethods: Array.isArray(settings.customPaymentMethods)
          ? settings.customPaymentMethods
          : state.customPaymentMethods,
        customCards: settings.customCards && typeof settings.customCards === 'object'
          ? settings.customCards
          : state.customCards,
        userNationality: typeof settings.userNationality === 'string'
          ? settings.userNationality
          : state.userNationality,
        strategyMode: settings.strategyMode || state.strategyMode,
        spendAmount: typeof settings.spendAmount === 'number' ? settings.spendAmount : state.spendAmount,
        showFeedbackUI: typeof settings.showFeedbackUI === 'boolean'
          ? settings.showFeedbackUI
          : state.showFeedbackUI,
        searchRadius: typeof settings.searchRadius === 'number' ? settings.searchRadius : state.searchRadius,
        searchResultLimit: typeof settings.searchResultLimit === 'number'
          ? settings.searchResultLimit
          : state.searchResultLimit,
        manualFloor: settings.manualFloor !== undefined ? settings.manualFloor : state.manualFloor,
        exploredStores: Array.isArray(settings.exploredStores)
          ? settings.exploredStores
          : state.exploredStores,
        settingsUpdatedAt: updatedAt,
      })),

      syncWithCloud: async (mode = 'auto') => {
        const user = get().authUser;
        if (!user) return;
        set({ syncStatus: 'syncing', syncError: null });
        try {
          const cloud = await fetchCloudUserSettings(user.id);
          const current = get();

          if (mode === 'push' || !cloud || (mode === 'auto' && current.settingsUpdatedAt > cloud.updatedAt)) {
            const uploadedAt = await upsertCloudUserSettings(user.id, extractSyncableSettings(current));
            set({
              settingsUpdatedAt: uploadedAt,
              lastSyncedAt: uploadedAt,
              syncStatus: 'synced',
              syncError: null,
            });
            return;
          }

          if (mode === 'pull' || current.settingsUpdatedAt === 0 || cloud.updatedAt >= current.settingsUpdatedAt) {
            get().applyCloudSettings(cloud.settings, cloud.updatedAt);
            set({
              lastSyncedAt: Date.now(),
              syncStatus: 'synced',
              syncError: null,
            });
          }
        } catch (err) {
          set({
            syncStatus: 'error',
            syncError: err instanceof Error ? err.message : '雲端同步失敗',
          });
        }
      },

      // 聯盟推廣卡與雲端卡預設以本地 mockCards 為初始 fallback
      cloudCards: mockCards,
      cardUpdatedAtMap: {},
      markCardRewardUpdated: (cardId, source) => set((state) => ({
        cardUpdatedAtMap: {
          ...state.cardUpdatedAtMap,
          [cardId]: { updatedAt: Date.now(), source },
        },
      })),
      fetchCloudCards: async () => {
        const result = await fetchCloudCardsConfig();
        if (result && result.cards.length > 0) {
          set((state) => ({
            cloudCards: result.cards,
            cardUpdatedAtMap: {
              ...state.cardUpdatedAtMap,
              ...result.updatedAtMap,
            },
          }));
        }
      },
      cloudFeedbackByTarget: {},
      storeCashAlerts: {},
      fetchCloudFeedback: async () => {
        const agg = await fetchCloudFeedbackStats();
        if (agg) {
          set({
            cloudFeedbackByTarget: agg.byTarget,
            storeCashAlerts: agg.cashAlertsByStore,
          });
        }
      },
      promotedCards: mockCards
        .filter((c) => c.isPromoted)
        .sort((a, b) => (b.priorityWeight ?? 0) - (a.priorityWeight ?? 0)),
      paymentAffiliates: [],
      isPromotedLoading: false,

      fetchPromotedCards: async () => {
        try {
          const supabase = createClient();
          if (!supabase) {
            // 未設定 Supabase 或格式無效：靜默使用本地 mock 推廣資料
            set({
              promotedCards: mockCards
                .filter((c) => c.isPromoted)
                .sort((a, b) => (b.priorityWeight ?? 0) - (a.priorityWeight ?? 0)),
            });
            return;
          }

          set({ isPromotedLoading: true });

          // 1. 讀取 promoted_cards 中 is_active = true 的推廣清單，按 priority_weight 高至低排序
          const { data, error } = await supabase
            .from('promoted_cards')
            .select('*')
            .eq('is_active', true)
            .order('priority_weight', { ascending: false });

          if (error || !data || data.length === 0) {
            set({
              promotedCards: mockCards
                .filter((c) => c.isPromoted)
                .sort((a, b) => (b.priorityWeight ?? 0) - (a.priorityWeight ?? 0)),
              isPromotedLoading: false,
            });
            return;
          }

          // 2. 將 Supabase 資料列轉換並與本地權益安全結合為 CreditCard
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const mappedCards: CreditCard[] = data.map((row: Record<string, any>) => {
            const cardId = row.card_id || row.id;
            const baseMock = mockCards.find((c) => c.id === cardId);

            return {
              id: cardId,
              name: row.name || baseMock?.name || '精選推薦卡',
              bank: row.bank || baseMock?.bank || '合作銀行',
              imageUrl: row.image_url || row.imageUrl || baseMock?.imageUrl || '/cards/cube.png',
              baseRate: Number(row.base_rate ?? row.baseRate ?? baseMock?.baseRate ?? 1.0),
              overseasBaseRate: Number(row.overseas_base_rate ?? row.overseasBaseRate ?? baseMock?.overseasBaseRate ?? 1.0),
              plans: row.plans || baseMock?.plans,
              planDetails: row.plan_details || row.planDetails || baseMock?.planDetails,
              rewards:
                row.rewards && Array.isArray(row.rewards) && row.rewards.length > 0
                  ? row.rewards
                  : baseMock?.rewards || [],
              excludedBaseStoreIds:
                row.excluded_base_store_ids || row.excludedBaseStoreIds || baseMock?.excludedBaseStoreIds,
              officialUrl: row.official_url || row.officialUrl || baseMock?.officialUrl,
              affiliateUrl: row.affiliate_url || row.affiliateUrl || baseMock?.affiliateUrl,
              isPromoted: true,
              promoHighlight: row.promo_highlight || row.promoHighlight || baseMock?.promoHighlight,
              priorityWeight: Number(row.priority_weight ?? row.priorityWeight ?? 0),
            };
          });

          // 3. 嘗試同步 payment_affiliates 表
          try {
            const { data: payData } = await supabase
              .from('payment_affiliates')
              .select('*')
              .eq('is_active', true)
              .order('priority_weight', { ascending: false });
            if (payData && payData.length > 0) {
              set({ paymentAffiliates: payData });
            }
          } catch {
            // 靜默略過可選表
          }

          set({
            promotedCards: mappedCards,
            isPromotedLoading: false,
          });
        } catch {
          // 斷網或意外時靜默 fallback，不報錯彈窗
          set({
            promotedCards: mockCards
              .filter((c) => c.isPromoted)
              .sort((a, b) => (b.priorityWeight ?? 0) - (a.priorityWeight ?? 0)),
            isPromotedLoading: false,
          });
        }
      },

      recordPageView: () => {
        set((state) => ({ pageViewCount: (state.pageViewCount || 0) + 1 }));
        void trackUsageEvent('page_view');
      },
      recordUsage: () => {
        set((state) => ({ usageCount: (state.usageCount || 0) + 1 }));
        void trackUsageEvent('usage');
      },
      setStoreFeedback: (storeId, type, reason, detail, storeName) => {
        set((state) => ({
          usageCount: (state.usageCount || 0) + 1,
          feedbackMap: {
            ...state.feedbackMap,
            [storeId]: {
              type,
              reason,
              detail,
              createdAt: Date.now(),
            }
          }
        }));
        void syncFeedbackToSupabase({
          targetType: 'store',
          targetId: storeId,
          targetName: storeName,
          voteType: type,
          reason,
          detail,
        }).then(() => {
          void get().fetchCloudFeedback();
        });
        void trackUsageEvent('feedback', undefined, {
          targetType: 'store',
          targetId: storeId,
          voteType: type,
        });
      },
      clearStoreFeedback: (storeId) => set((state) => {
        const newFeedbackMap = { ...state.feedbackMap };
        delete newFeedbackMap[storeId];
        return { feedbackMap: newFeedbackMap };
      }),
      setCardFeedback: (cardId, type, reason, detail) => {
        const state = get();
        const card = state.customCards[cardId] || state.cloudCards.find((c) => c.id === cardId) || mockCards.find((c) => c.id === cardId);
        set((prev) => ({
          usageCount: (prev.usageCount || 0) + 1,
          cardFeedbackMap: {
            ...prev.cardFeedbackMap,
            [cardId]: {
              type,
              reason,
              detail,
              createdAt: Date.now(),
            }
          }
        }));
        void syncFeedbackToSupabase({
          targetType: 'card',
          targetId: cardId,
          targetName: card ? `${card.bank} ${card.name}` : undefined,
          voteType: type,
          reason,
          detail,
        });
        void trackUsageEvent('feedback', undefined, {
          targetType: 'card',
          targetId: cardId,
          voteType: type,
        });
      },
      clearCardFeedback: (cardId) => set((state) => {
        const newMap = { ...state.cardFeedbackMap };
        delete newMap[cardId];
        return { cardFeedbackMap: newMap };
      }),

      setStrategyMode: (mode) => set((state) => ({ strategyMode: mode, usageCount: (state.usageCount || 0) + 1 })),
      setSpendAmount: (amount) => set((state) => ({ spendAmount: amount, usageCount: (state.usageCount || 0) + 1 })),
      setShowFeedbackUI: (visible) => set({ showFeedbackUI: visible }),
      setSearchRadius: (radius) => set({ searchRadius: Math.max(100, Math.min(5000, radius)) }),
      setSearchResultLimit: (limit) => set({ searchResultLimit: Math.max(1, Math.min(20, limit)) }),
      setManualFloor: (floor) => set({ manualFloor: floor }),
      setGeminiApiKey: (key) => set({ geminiApiKey: key, geminiQuotaExceeded: false }),
      setAiProvider: (provider) => set({ aiProvider: provider, geminiQuotaExceeded: false }),
      setAiModel: (model) => set({ aiModel: model }),
      setAiBaseUrl: (url) => set({ aiBaseUrl: url }),
      setGoogleMapsApiKey: (key) => set({ googleMapsApiKey: key, googleMapsQuotaExceeded: false }),
      setUserNationality: (nationality) => set({ userNationality: nationality }),
      setGeminiQuotaExceeded: (exceeded) => set({ geminiQuotaExceeded: exceeded }),
      setGoogleMapsQuotaExceeded: (exceeded) => set({ googleMapsQuotaExceeded: exceeded }),
      toggleCard: (cardId) => set((state) => {
        const isOwned = state.ownedCardIds.includes(cardId);

        const newCustomCards = { ...state.customCards };
        // If turning on and not in customCards, initialize from mockData
        if (!isOwned && !newCustomCards[cardId]) {
          const defaultCard = mockCards.find(c => c.id === cardId);
          if (defaultCard) {
            newCustomCards[cardId] = JSON.parse(JSON.stringify(defaultCard));
            if (defaultCard.plans && defaultCard.plans.length > 0 && !newCustomCards[cardId].selectedPlan) {
              newCustomCards[cardId].selectedPlan = defaultCard.plans[0];
            }
          }
        }

        return {
          ownedCardIds: isOwned
            ? state.ownedCardIds.filter((id) => id !== cardId)
            : [...state.ownedCardIds, cardId],
          customCards: newCustomCards
        };
      }),

      togglePaymentMethod: (methodId) => set((state) => {
        if (state.ownedPaymentMethods.includes(methodId)) {
          return { ownedPaymentMethods: state.ownedPaymentMethods.filter((id) => id !== methodId) };
        } else {
          return { ownedPaymentMethods: [...state.ownedPaymentMethods, methodId] };
        }
      }),
      addCustomPaymentMethod: (name) => {
        const trimmed = name.trim();
        const id = `custom_pay_${Date.now()}` as PaymentMethod;
        if (!trimmed) return id;
        set((state) => {
          const exists = state.customPaymentMethods.find(
            (m) => m.name.toLowerCase() === trimmed.toLowerCase()
          );
          if (exists) {
            return {
              ownedPaymentMethods: state.ownedPaymentMethods.includes(exists.id)
                ? state.ownedPaymentMethods
                : [...state.ownedPaymentMethods, exists.id],
            };
          }
          return {
            customPaymentMethods: [...state.customPaymentMethods, { id, name: trimmed }],
            ownedPaymentMethods: [...state.ownedPaymentMethods, id],
          };
        });
        return id;
      },
      deleteCustomPaymentMethod: (methodId) => set((state) => ({
        customPaymentMethods: state.customPaymentMethods.filter((m) => m.id !== methodId),
        ownedPaymentMethods: state.ownedPaymentMethods.filter((id) => id !== methodId),
      })),

      addLocation: (lat, lng) => set((state) => ({
        locationHistory: [...state.locationHistory, { lat, lng, timestamp: Date.now() }],
      })),

      setCurrentLocation: (lat, lng) => set({ currentLocation: { lat, lng } }),

      markStoreExplored: (store) => set((state) => {
        const already = state.exploredStores.some(s => s.id === store.id);
        if (already) return state; // 避免重複紀錄
        return {
          exploredStores: [
            { ...store, exploredAt: Date.now() },
            ...state.exploredStores,
          ].slice(0, 50) // 最多保留 50 筆
        };
      }),

      clearExploredStores: () => set({ exploredStores: [] }),

      setPendingStoreId: (id) => set({ pendingStoreId: id }),

      updateCardDetails: (cardId, updates) => set((state) => {
        const card = state.customCards[cardId];
        if (!card) {
          // If editing a mock card's details, copy it first
          const mockCard = mockCards.find(c => c.id === cardId);
          if (!mockCard) return state;
          return {
            customCards: {
              ...state.customCards,
              [cardId]: { ...mockCard, ...updates }
            },
            cardUpdatedAtMap: {
              ...state.cardUpdatedAtMap,
              [cardId]: { updatedAt: Date.now(), source: state.cardUpdatedAtMap[cardId]?.source || 'manual' },
            },
          };
        }
        return {
          customCards: {
            ...state.customCards,
            [cardId]: { ...card, ...updates }
          },
          cardUpdatedAtMap: {
            ...state.cardUpdatedAtMap,
            [cardId]: { updatedAt: Date.now(), source: state.cardUpdatedAtMap[cardId]?.source || 'manual' },
          },
        };
      }),

      updateCardBaseRates: (cardId, baseRate, overseasBaseRate) => set((state) => {
        const card = state.customCards[cardId];
        if (!card) return state;
        return {
          customCards: {
            ...state.customCards,
            [cardId]: { ...card, baseRate, overseasBaseRate }
          }
        };
      }),

      updateCardReward: (cardId, rewardId, updates) => set((state) => {
        const card = state.customCards[cardId];
        if (!card) return state;
        return {
          customCards: {
            ...state.customCards,
            [cardId]: {
              ...card,
              rewards: card.rewards.map(r => r.id === rewardId ? { ...r, ...updates } : r)
            }
          }
        };
      }),

      addCardReward: (cardId, reward) => set((state) => {
        const card = state.customCards[cardId];
        if (!card) return state;
        return {
          customCards: {
            ...state.customCards,
            [cardId]: {
              ...card,
              rewards: [...card.rewards, reward]
            }
          }
        };
      }),

      deleteCardReward: (cardId, rewardId) => set((state) => {
        const card = state.customCards[cardId];
        if (!card) return state;
        return {
          customCards: {
            ...state.customCards,
            [cardId]: {
              ...card,
              rewards: card.rewards.filter(r => r.id !== rewardId)
            }
          }
        };
      }),

      updateCardPlan: (cardId, plan) => set((state) => {
        const mock = mockCards.find(c => c.id === cardId);
        const card = state.customCards[cardId] || mock;
        if (!card) return state;
        const ownedCardIds = state.ownedCardIds.includes(cardId)
          ? state.ownedCardIds
          : [...state.ownedCardIds, cardId];
        const userCustomRewards = (card.rewards || []).filter(r => r.id && r.id.startsWith('custom_'));
        return {
          ownedCardIds,
          customCards: {
            ...state.customCards,
            [cardId]: {
              ...card,
              ...(mock ? {
                plans: mock.plans,
                planDetails: mock.planDetails,
                officialUrl: mock.officialUrl,
                rewards: [...mock.rewards, ...userCustomRewards]
              } : {}),
              selectedPlan: plan
            }
          }
        };
      }),

      updateCardAccountLevel: (cardId, level) => set((state) => {
        const mock = mockCards.find(c => c.id === cardId);
        const card = state.customCards[cardId] || mock;
        if (!card) return state;
        const ownedCardIds = state.ownedCardIds.includes(cardId)
          ? state.ownedCardIds
          : [...state.ownedCardIds, cardId];
        const userCustomRewards = (card.rewards || []).filter(r => r.id && r.id.startsWith('custom_'));
        return {
          ownedCardIds,
          customCards: {
            ...state.customCards,
            [cardId]: {
              ...card,
              ...(mock ? {
                plans: mock.plans,
                planDetails: mock.planDetails,
                officialUrl: mock.officialUrl,
                rewards: [...mock.rewards, ...userCustomRewards]
              } : {}),
              accountLevel: level
            }
          }
        };
      }),

      getCardData: (cardId) => {
        const state = get();
        const mock = mockCards.find(c => c.id === cardId);
        const custom = state.customCards[cardId];
        if (mock && custom) {
          const userCustomRewards = (custom.rewards || []).filter(r => r.id && r.id.startsWith('custom_'));
          return {
            ...mock,
            ...custom,
            plans: mock.plans,
            planDetails: mock.planDetails,
            officialUrl: mock.officialUrl,
            rewards: [...mock.rewards, ...userCustomRewards],
            selectedPlan: custom.selectedPlan || (mock.plans && mock.plans.length > 0 ? mock.plans[0] : undefined),
            accountLevel: custom.accountLevel || 'level2',
          };
        }
        if (custom) return custom;
        return mock;
      },

      addNewCard: (card) => {
        const id = `custom_${Date.now()}`;
        set((state) => ({
          customCards: {
            ...state.customCards,
            [id]: { ...card, id }
          },
          ownedCardIds: [...state.ownedCardIds, id],
          cardUpdatedAtMap: {
            ...state.cardUpdatedAtMap,
            [id]: { updatedAt: Date.now(), source: 'ai' },
          },
        }));
        return id;
      },

      deleteCard: (cardId) => {
        set((state) => {
          const newCustomCards = { ...state.customCards };
          delete newCustomCards[cardId];
          return {
            customCards: newCustomCards,
            ownedCardIds: state.ownedCardIds.filter(id => id !== cardId)
          };
        });
      }
    }),
    {
      name: 'card-store',
      partialize: (state) => {
        const {
          authUser: _authUser,
          syncStatus: _syncStatus,
          lastSyncedAt: _lastSyncedAt,
          syncError: _syncError,
          isPromotedLoading: _isPromotedLoading,
          storeSubmissions: _storeSubmissions,
          userPoints: _userPoints,
          pointsLedger: _pointsLedger,
          ...persisted
        } = state;
        void _authUser;
        void _syncStatus;
        void _lastSyncedAt;
        void _syncError;
        void _isPromotedLoading;
        void _storeSubmissions;
        void _userPoints;
        void _pointsLedger;
        return persisted;
      },
    }
  )
);

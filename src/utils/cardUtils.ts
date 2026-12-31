import { CreditCard, CardReward, PaymentMethod, Store } from "@/data/mockData";
import { CustomCard } from "@/store/useCardStore";

export type StrategyMode = 'amount' | 'uncapped' | 'max_rate'; // 'amount': 精算用卡 | 'uncapped': 懶人刷卡 | 'max_rate': 推薦更強神卡（比對市場未持有卡，更高則推薦，無更高則照舊）

/**
 * 徹底安全合併 mock 卡片與使用者 customCards：
 * 確保官方卡片（如大戶 DAWHO、國泰 CUBE、台新 Richart）的權益規則 (rewards)、方案 (plans)、方案細節 (planDetails)
 * 永遠保有代碼中最新的 requiredPlan 等設定，不被 localStorage 舊資料覆蓋，
 * 同時完美保留使用者在錢包選定的方案 (selectedPlan)、扣繳等級 (accountLevel) 與自訂新增的卡片或優惠。
 */
export function getMergedCards(
  mockCards: CreditCard[],
  customCards: Record<string, CustomCard>
): CustomCard[] {
  return [
    ...mockCards.map((mock) => {
      const custom = customCards[mock.id];
      const defaultPlan = mock.plans && mock.plans.length > 0 ? mock.plans[0] : undefined;
      if (!custom) {
        return {
          ...mock,
          selectedPlan: defaultPlan,
          accountLevel: 'level2' as const,
        };
      }

      // 保留使用者手動在卡片詳情內新增的自訂加碼 (以 custom_ 開頭)
      const userCustomRewards = (custom.rewards || []).filter(
        (r) => r.id && r.id.startsWith('custom_')
      );

      return {
        ...mock,
        ...custom,
        plans: mock.plans,
        planDetails: mock.planDetails,
        officialUrl: mock.officialUrl,
        rewards: [...mock.rewards, ...userCustomRewards],
        selectedPlan: custom.selectedPlan || defaultPlan,
        accountLevel: custom.accountLevel || 'level2',
      };
    }),
    ...Object.values(customCards).filter((c) => !mockCards.find((mc) => mc.id === c.id)),
  ];
}

export interface EvaluatedReward {
  card: CustomCard;
  rewardInfo: {
    description: string;
    totalRate: number;
    baseRate: number;
    extraRate: number;
    paymentMethod: PaymentMethod;
    /** 該加碼原本要求的方案（顯示「建議切換」提示用） */
    requiredPlan?: string;
    /** 使用者目前選定的方案 */
    selectedPlan?: string;
    /** true = 使用者目前方案符合，false = 需要切換方案才能拿到這個回饋 */
    planMatched: boolean;
    /** 是否無上限 */
    isUncapped: boolean;
    /** 上限金額（元）0=無上限 */
    monthlyCap: number;
    /** 預估拿到回饋金額 (元) */
    estimatedReward: number;
    /** 是否命中日期條件（例：週三限定、週末限定） */
    isDateMatched: boolean;
    /** 日期提示文字 */
    dateHint?: string;
  };
}

/**
 * 檢查日期與星期限制
 */
function checkDateRestriction(reward: CardReward, targetDate: Date = new Date()): { matched: boolean; hint?: string } {
  const day = targetDate.getDay(); // 0 = 週日, 1 = 週一 ... 6 = 週六
  const isWeekend = day === 0 || day === 6;

  // 1. 截止日檢查
  if (reward.validUntil) {
    const until = new Date(reward.validUntil);
    if (targetDate > until) {
      return { matched: false, hint: `已於 ${reward.validUntil} 截止` };
    }
  }

  // 2. 指定星期檢查 (e.g. 玉山全聯週三 [3])
  if (reward.daysOfWeek && reward.daysOfWeek.length > 0) {
    if (!reward.daysOfWeek.includes(day)) {
      const dayNames = ['日', '一', '二', '三', '四', '五', '六'];
      const targetDays = reward.daysOfWeek.map(d => `週${dayNames[d]}`).join('、');
      return { matched: false, hint: `限${targetDays}使用 (今日週${dayNames[day]})` };
    }
  }

  // 3. 假日限定檢查 (e.g. 台新假日刷)
  if (reward.isHolidayOnly && !isWeekend) {
    return { matched: false, hint: '限週六日及例假日 (今日非假日)' };
  }

  return { matched: true };
}

/**
 * 檢查 reward 是否匹配指定的 store
 */
function isRewardMatchingStore(
  reward: CardReward,
  storeId: string,
  storeCategory?: string,
  spendAmount: number = 0
): boolean {
  // 1. 若該優惠明確排除了此店家，直接不適用
  if (reward.excludedStoreIds && reward.excludedStoreIds.includes(storeId)) {
    return false;
  }

  // 2. 最低消費金額限制檢查 (若有指定)
  if (reward.minSpend && spendAmount > 0 && spendAmount < reward.minSpend) {
    return false;
  }

  // 3. 精確 storeId 匹配
  if (reward.storeId === storeId) return true;

  // 4. overseas:ALL 匹配所有海外
  if (reward.storeId === 'overseas:ALL' && storeId.startsWith('overseas:')) return true;

  // 5. 通路類別匹配（有 category 限制）
  if (reward.storeId === 'all' && reward.storeCategory) {
    return !!storeCategory && reward.storeCategory === storeCategory;
  }

  // 6. 全通路匹配（無 category 限制）
  if (reward.storeId === 'all' && !reward.storeCategory) return true;

  return false;
}

export function getBestCardsForStore(
  storeId: string,
  ownedCardIds: string[],
  ownedPaymentMethods: PaymentMethod[],
  allCards: CustomCard[],
  storeCategory?: string,
  options?: {
    strategy?: StrategyMode; // 'amount' | 'uncapped'
    spendAmount?: number;     // 預設 500
    currentDate?: Date;       // 預設當下日期
    verifiedSupportedMethods?: string[]; // 社群實測驗證通過的店家支援支付方式
    cashOnly?: boolean;       // 社群實測驗證該店僅收現金
  }
): EvaluatedReward[] {
  const strategy = options?.strategy || 'amount';
  const spendAmount = options?.spendAmount !== undefined ? options?.spendAmount : 500;
  const currentDate = options?.currentDate || new Date();
  const verifiedMethods = options?.verifiedSupportedMethods;

  if (options?.cashOnly) return [];
  if (verifiedMethods && verifiedMethods.length > 0 && !verifiedMethods.some((m) => m !== 'cash')) {
    return [];
  }

  const ownedCards = allCards.filter(card => ownedCardIds.includes(card.id));
  if (ownedCards.length === 0) return [];

  const validRewards: EvaluatedReward[] = [];

  ownedCards.forEach(card => {
    // 取得該卡目前使用者設定的方案（若未設定則取第一個方案為預設）
    const activePlan = card.selectedPlan || (card.plans && card.plans.length > 0 ? card.plans[0] : undefined);

    // 檢查此卡片在此店家是否被排除「一般消費基礎回饋」
    const isBaseExcluded = card.excludedBaseStoreIds?.includes(storeId);
    const physicalSupported = !verifiedMethods || verifiedMethods.length === 0 || verifiedMethods.includes('physical');
    const effectiveBaseRate = isBaseExcluded || !physicalSupported ? 0 : card.baseRate;

    // 基準預設：一般消費（通常無上限）
    let bestMatch: EvaluatedReward['rewardInfo'] = {
      description: isBaseExcluded
        ? '一般消費 (該通路不回饋)'
        : !physicalSupported
          ? '社群回報該店不支援實體卡'
          : '一般消費 (無上限)',
      totalRate: effectiveBaseRate,
      baseRate: effectiveBaseRate,
      extraRate: 0,
      paymentMethod: 'physical',
      requiredPlan: undefined,
      selectedPlan: activePlan,
      planMatched: true,
      isUncapped: true,
      monthlyCap: 0,
      estimatedReward: Math.round(spendAmount * (effectiveBaseRate / 100)),
      isDateMatched: true,
    };

    let hasSpecificReward = false;

    card.rewards.forEach(reward => {
      // 0. 方案限制嚴格比對：
      // 在「精算用卡 (amount)」與「懶人刷卡 (uncapped)」模式下，嚴格依照使用者在錢包設定的方案比較！
      // 若該加碼優惠要求特定方案且與使用者設定的方案不符，直接跳過不生效（該通路只能拿基礎回饋或符合方案之加碼）
      if (strategy !== 'max_rate' && reward.requiredPlan) {
        if (!activePlan || reward.requiredPlan !== activePlan) {
          return;
        }
      }

      // 1. 「傻人無上限刷卡」模式：若不是無上限 (monthlyCap > 0)，直接略過！
      const isUncapped = reward.monthlyCap === 0 || reward.monthlyCap === undefined;
      if (strategy === 'uncapped' && !isUncapped) {
        return;
      }

      // 2. 支付方式使用者必須擁有，且需符合店家已驗證的支援支付方式
      const isMethodOwned =
        reward.paymentMethod === 'all' ||
        ownedPaymentMethods.includes(reward.paymentMethod);
      if (!isMethodOwned) return;

      if (
        verifiedMethods &&
        verifiedMethods.length > 0 &&
        reward.paymentMethod !== 'all' &&
        !verifiedMethods.includes(reward.paymentMethod)
      ) {
        return;
      }

      // 3. 店家是否適用（支援 excludedStoreIds 與 storeCategory 匹配）
      const storeMatches = isRewardMatchingStore(reward, storeId, storeCategory, spendAmount);
      if (!storeMatches) return;

      // 4. 當下日期 / 星期條件檢查
      const dateCheck = checkDateRestriction(reward, currentDate);
      if (!dateCheck.matched) {
        // 日期未符，跳過不推薦
        return;
      }

      const isOverseas = reward.storeId.startsWith('overseas:') || storeId.startsWith('overseas:');
      const base = isOverseas
        ? (card.overseasBaseRate ?? card.baseRate)
        : effectiveBaseRate;

      // 帳戶扣繳等級檢查 (例如台新 Richart 卡 Level 1 vs Level 2)
      let effectiveExtraRate = reward.extraRate;
      if (card.accountLevel === 'level1') {
        if (reward.level1ExtraRate !== undefined) {
          effectiveExtraRate = reward.level1ExtraRate;
        } else if (card.id === 'c2' || card.name.includes('Richart')) {
          // 未設定自動扣繳 (Level 1)，指定通路回饋降至最高 1.3% (0.5% base + 0.8% extra)
          effectiveExtraRate = Math.min(reward.extraRate, 0.8);
        }
      }

      const totalRate = base + effectiveExtraRate;

      // 計算預估實際可得回饋金額（考慮上限）
      const baseReward = spendAmount * (base / 100);
      const rawExtraReward = spendAmount * (effectiveExtraRate / 100);
      const cappedExtraReward = reward.monthlyCap && reward.monthlyCap > 0
        ? Math.min(rawExtraReward, reward.monthlyCap)
        : rawExtraReward;
      const estimatedReward = Math.round(baseReward + cappedExtraReward);

      // 5. 方案是否已選
      const planMatched =
        !reward.requiredPlan || activePlan === reward.requiredPlan;

      // 電子支付優先權分數（電子支付 > 實體卡）
      const isMobilePayment = reward.paymentMethod !== 'physical' && reward.paymentMethod !== 'all';
      const bestIsMobile = bestMatch.paymentMethod !== 'physical' && bestMatch.paymentMethod !== 'all';

      // 比較覆蓋邏輯（尋找該卡在該店家的最佳回饋方案）：
      if (hasSpecificReward) {
        if (strategy === 'max_rate') {
          // 推薦更強神卡模式：追求能達到的最高趴數（若需切換方案則推薦切換）
          if (totalRate < bestMatch.totalRate) return;
          if (totalRate === bestMatch.totalRate) {
            // 回饋率相同時，已選定的方案優先於未選定方案
            if (bestMatch.planMatched && !planMatched) return;
            // 回饋率相同且方案狀態相同時，電子支付優先
            if (bestMatch.planMatched === planMatched && bestIsMobile && !isMobilePayment) return;
          }
        } else {
          // 精算用卡 (amount) 與 懶人刷卡 (uncapped) 模式：
          // 前面已過濾掉與 activePlan 不符的加碼，此處皆為有效優惠
          if (strategy === 'amount') {
            if (estimatedReward < bestMatch.estimatedReward) return;
            if (estimatedReward === bestMatch.estimatedReward && totalRate < bestMatch.totalRate) return;
          } else {
            if (totalRate < bestMatch.totalRate) return;
          }
          if (totalRate === bestMatch.totalRate && bestIsMobile && !isMobilePayment) return;
        }
      }

      hasSpecificReward = true;
      const rewardDesc = card.accountLevel === 'level1' && reward.requiredPlan
        ? reward.description.replace(/最高\s*[\d.]+%/, '最高 1.3%(L1)').replace(/Level\s*2/g, 'Level 1')
        : reward.description;

      bestMatch = {
        description: rewardDesc,
        totalRate,
        baseRate: base,
        extraRate: effectiveExtraRate,
        paymentMethod: reward.paymentMethod,
        requiredPlan: reward.requiredPlan,
        selectedPlan: activePlan,
        planMatched,
        isUncapped,
        monthlyCap: reward.monthlyCap || 0,
        estimatedReward,
        isDateMatched: true,
        dateHint: dateCheck.hint,
      };
    });

    if (!physicalSupported && !hasSpecificReward) return;
    validRewards.push({ card, rewardInfo: bestMatch });
  });

  // 排序：
  // 1. 排除 totalRate === 0 置底
  // 2. 若為 max_rate 模式：純粹按最高回饋率 (%) 降序排列（追求極致趴數）
  // 3. 若為 amount / uncapped 模式：方案已吻合 (planMatched) 優先，再看金額/費率
  // 4. 💡 同回饋率下：電子支付優先於實體信用卡（pxpayplus, linepay, applepay... > physical）
  validRewards.sort((a, b) => {
    if (a.rewardInfo.totalRate === 0 && b.rewardInfo.totalRate > 0) return 1;
    if (b.rewardInfo.totalRate === 0 && a.rewardInfo.totalRate > 0) return -1;

    if (strategy === 'max_rate') {
      if (b.rewardInfo.totalRate !== a.rewardInfo.totalRate) {
        return b.rewardInfo.totalRate - a.rewardInfo.totalRate;
      }
      if (a.rewardInfo.planMatched !== b.rewardInfo.planMatched) {
        return a.rewardInfo.planMatched ? -1 : 1;
      }
    } else {
      if (a.rewardInfo.planMatched !== b.rewardInfo.planMatched) {
        return a.rewardInfo.planMatched ? -1 : 1;
      }
    }

    if (strategy === 'amount') {
      if (b.rewardInfo.estimatedReward !== a.rewardInfo.estimatedReward) {
        return b.rewardInfo.estimatedReward - a.rewardInfo.estimatedReward;
      }
    }

    if (b.rewardInfo.totalRate !== a.rewardInfo.totalRate) {
      return b.rewardInfo.totalRate - a.rewardInfo.totalRate;
    }

    // 回饋相同時：電子支付優先排在實體卡前面
    const isMobileA = a.rewardInfo.paymentMethod !== 'physical';
    const isMobileB = b.rewardInfo.paymentMethod !== 'physical';
    if (isMobileA !== isMobileB) {
      return isMobileA ? -1 : 1;
    }

    return 0;
  });

  return validRewards;
}

export interface PromotedCardRecommendation {
  card: CreditCard;
  bestReward: EvaluatedReward['rewardInfo'];
  extraRewardAmount: number; // 比使用者手頭最佳卡多賺的金額 (元)
  rateDiff: number;          // 回饋率差距百分點 (如 10% - 3% = 7%)
  strategyMode: StrategyMode;
}

/**
 * 評估並取得未持有推廣分潤卡之推薦（具備防干擾門檻）
 */
export function getPromotedCardRecommendation(
  storeId: string,
  ownedCardIds: string[],
  allCards: (CreditCard | CustomCard)[],
  bestOwnedCard?: EvaluatedReward,
  storeCategory?: string,
  options?: {
    strategy?: StrategyMode;
    spendAmount?: number;
    currentDate?: Date;
    promotedCards?: CreditCard[];
  }
): PromotedCardRecommendation | null {
  const strategy = options?.strategy || 'amount';
  const spendAmount = options?.spendAmount !== undefined ? options?.spendAmount : 500;
  const currentDate = options?.currentDate || new Date();

  // 💡 精算用卡 (amount) 與 懶人刷卡 (uncapped) 僅精算持卡，不做辦卡推薦！只有在「推薦更強神卡 (max_rate)」模式下才進行市場卡片比對推薦
  if (strategy !== 'max_rate') {
    return null;
  }

  // 1. 優先比對從 Supabase 抓下來的 promotedCards 清單（排除用戶已持有的 ownedCardIds）
  const cloudPromoted = (options?.promotedCards || []).filter(
    (card) => !ownedCardIds.includes(card.id)
  );

  const fallbackCandidates = allCards.filter(
    (card) => !ownedCardIds.includes(card.id) && !cloudPromoted.some((p) => p.id === card.id)
  );

  const unownedCandidates = cloudPromoted.length > 0
    ? [...cloudPromoted, ...fallbackCandidates]
    : fallbackCandidates;

  if (unownedCandidates.length === 0) return null;

  // 2. 評估每一張未持有的卡在該店家的最高可能回饋
  const evaluatedPromoted: Array<{
    card: CreditCard;
    bestMatch: EvaluatedReward['rewardInfo'];
  }> = [];

  for (const rawCard of unownedCandidates) {
    const card: CreditCard = {
      ...rawCard,
      affiliateUrl:
        rawCard.affiliateUrl ||
        `https://www.google.com/search?q=${encodeURIComponent(rawCard.bank + ' ' + rawCard.name + ' 申辦')}`,
    };
    const isBaseExcluded = card.excludedBaseStoreIds?.includes(storeId);
    const effectiveBaseRate = isBaseExcluded ? 0 : card.baseRate;
    const isOverseas = storeId.startsWith('overseas:');
    const base = isOverseas ? (card.overseasBaseRate ?? card.baseRate) : effectiveBaseRate;

    let bestMatch: EvaluatedReward['rewardInfo'] = {
      description: isBaseExcluded ? '一般消費 (該通路不回饋)' : '一般消費',
      totalRate: effectiveBaseRate,
      baseRate: effectiveBaseRate,
      extraRate: 0,
      paymentMethod: 'all',
      requiredPlan: undefined,
      selectedPlan: undefined,
      planMatched: true,
      isUncapped: true,
      monthlyCap: 0,
      estimatedReward: Math.round(spendAmount * (effectiveBaseRate / 100)),
      isDateMatched: true,
    };

    // 遍歷所有優惠，推廣卡預設享有 Level 2 自動扣繳完整優惠
    card.rewards.forEach((reward) => {
      const isUncapped = reward.monthlyCap === 0 || reward.monthlyCap === undefined;

      const storeMatches = isRewardMatchingStore(
        reward,
        storeId,
        storeCategory,
        0
      );
      if (!storeMatches) return;

      const dateCheck = checkDateRestriction(reward, currentDate);
      if (!dateCheck.matched) return;

      const totalRate = base + reward.extraRate;
      const baseReward = spendAmount * (base / 100);
      const rawExtraReward = spendAmount * (reward.extraRate / 100);
      const cappedExtraReward = reward.monthlyCap && reward.monthlyCap > 0
        ? Math.min(rawExtraReward, reward.monthlyCap)
        : rawExtraReward;
      const estimatedReward = Math.round(baseReward + cappedExtraReward);

      if (totalRate > bestMatch.totalRate) {
        bestMatch = {
          description: reward.description,
          totalRate,
          baseRate: base,
          extraRate: reward.extraRate,
          paymentMethod: reward.paymentMethod,
          requiredPlan: reward.requiredPlan,
          selectedPlan: reward.requiredPlan,
          planMatched: true,
          isUncapped,
          monthlyCap: reward.monthlyCap || 0,
          estimatedReward,
          isDateMatched: true,
          dateHint: dateCheck.hint,
        };
      }
    });

    if (bestMatch.totalRate > 0) {
      evaluatedPromoted.push({ card, bestMatch });
    }
  }

  if (evaluatedPromoted.length === 0) return null;

  // 3. 排序挑選出市場未持有卡中「最高回饋率」的神卡
  evaluatedPromoted.sort((a, b) => {
    // 依最高回饋率降序
    if (b.bestMatch.totalRate !== a.bestMatch.totalRate) {
      return b.bestMatch.totalRate - a.bestMatch.totalRate;
    }
    // 若回饋率相同，優先推薦 priority_weight 較高的卡片
    const weightA = a.card.priorityWeight ?? 0;
    const weightB = b.card.priorityWeight ?? 0;
    if (weightB !== weightA) {
      return weightB - weightA;
    }
    // 同回饋率下：優先排有聯盟合作推廣 (isPromoted / affiliateUrl) 的卡
    const promoA = a.card.isPromoted ? 1 : 0;
    const promoB = b.card.isPromoted ? 1 : 0;
    return promoB - promoA;
  });

  const topPromo = evaluatedPromoted[0];
  const promoRate = topPromo.bestMatch.totalRate;
  const promoAmount = topPromo.bestMatch.estimatedReward;

  // 使用者手頭最佳卡片的數據
  const ownedRate = bestOwnedCard ? bestOwnedCard.rewardInfo.totalRate : 0;
  const ownedAmount = bestOwnedCard ? bestOwnedCard.rewardInfo.estimatedReward : 0;

  const extraRewardAmount = Math.max(0, promoAmount - ownedAmount);
  const rateDiff = Number((promoRate - ownedRate).toFixed(1));

  // 4. 只有當市場未持有卡之最高回饋率高於手頭最佳卡時才推薦，否則回傳 null（代表手頭卡已夠用）
  if (rateDiff > 0) {
    return {
      card: topPromo.card,
      bestReward: topPromo.bestMatch,
      extraRewardAmount,
      rateDiff,
      strategyMode: strategy,
    };
  }
  return null;
}

import { createClient } from '@/lib/supabase/client';
import { CreditCard, CardReward, PlanInfo, mockCards } from '@/data/mockData';

const DEVICE_ID_KEY = 'paysmart_device_id_v1';

export function getAnonymousDeviceId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return 'anonymous';
  }
}

export interface CloudFeedbackSummary {
  targetId: string;
  upCount: number;
  downCount: number;
  totalCount: number;
  latestCreatedAt: number;
  upReasons: Record<string, number>;
  reasons: Record<string, number>;
}

export interface StoreCashAlert {
  storeId: string;
  cashOnlyReports: number;
  totalReports: number;
  ratioPercent: number;
  latestCreatedAt: number;
}

export interface CloudFeedbackAggregation {
  byTarget: Record<string, CloudFeedbackSummary>;
  cashAlertsByStore: Record<string, StoreCashAlert>;
}

export function makePaymentFeedbackKey(storeId: string, cardId: string, paymentMethod: string): string {
  return `${storeId}::${cardId}::${paymentMethod}`;
}

export function getMonthKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function isFeedbackStale(feedbackCreatedAt: number, cardUpdatedAt?: number): boolean {
  if (!feedbackCreatedAt) return false;
  if (getMonthKey(feedbackCreatedAt) !== getMonthKey(Date.now())) {
    return true;
  }
  if (cardUpdatedAt && feedbackCreatedAt < cardUpdatedAt) {
    return true;
  }
  return false;
}

export async function fetchCloudFeedbackStats(): Promise<CloudFeedbackAggregation | null> {
  try {
    const supabase = createClient();
    if (!supabase) return null;

    const { data, error } = await supabase
      .from('feedback_reports')
      .select('target_type, target_id, vote_type, reason, created_at')
      .in('target_type', ['store', 'payment'])
      .order('created_at', { ascending: false })
      .limit(500);

    if (error || !data) return null;

    const byTarget: Record<string, CloudFeedbackSummary> = {};
    const storeCounters: Record<string, { cashOnly: number; total: number; latestAt: number }> = {};

    for (const row of data as Array<{
      target_type: string;
      target_id: string;
      vote_type: 'up' | 'down';
      reason?: string | null;
      created_at: string;
    }>) {
      const ts = new Date(row.created_at).getTime() || Date.now();
      const tid = row.target_id;
      if (!byTarget[tid]) {
        byTarget[tid] = {
          targetId: tid,
          upCount: 0,
          downCount: 0,
          totalCount: 0,
          latestCreatedAt: ts,
          upReasons: {},
          reasons: {},
        };
      }
      const summary = byTarget[tid];
      if (ts > summary.latestCreatedAt) summary.latestCreatedAt = ts;
      if (row.vote_type === 'up') {
        summary.upCount += 1;
        if (row.reason?.trim()) {
          const ur = row.reason.trim();
          summary.upReasons[ur] = (summary.upReasons[ur] || 0) + 1;
        }
      } else {
        summary.downCount += 1;
        const r = row.reason?.trim() || '其他原因';
        summary.reasons[r] = (summary.reasons[r] || 0) + 1;
      }
      summary.totalCount += 1;

      // 彙整該店家的「整家店僅收現金 / 都不能刷卡」比例
      const storeId = tid.includes('::') ? tid.split('::')[0] : tid;
      if (!storeCounters[storeId]) {
        storeCounters[storeId] = { cashOnly: 0, total: 0, latestAt: ts };
      }
      storeCounters[storeId].total += 1;
      if (ts > storeCounters[storeId].latestAt) storeCounters[storeId].latestAt = ts;
      if (
        row.vote_type === 'down' &&
        row.reason &&
        (row.reason.includes('僅收現金') || row.reason.includes('只收現金') || row.reason.includes('不可用信用卡'))
      ) {
        storeCounters[storeId].cashOnly += 1;
      }
    }

    const cashAlertsByStore: Record<string, StoreCashAlert> = {};
    for (const [storeId, c] of Object.entries(storeCounters)) {
      if (c.cashOnly > 0) {
        cashAlertsByStore[storeId] = {
          storeId,
          cashOnlyReports: c.cashOnly,
          totalReports: c.total,
          ratioPercent: Math.round((c.cashOnly / Math.max(1, c.total)) * 100),
          latestCreatedAt: c.latestAt,
        };
      }
    }

    return { byTarget, cashAlertsByStore };
  } catch {
    return null;
  }
}

export async function syncFeedbackToSupabase(params: {
  targetType: 'store' | 'card';
  targetId: string;
  targetName?: string;
  voteType: 'up' | 'down';
  reason?: string;
  detail?: string;
}): Promise<void> {
  try {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from('feedback_reports').insert({
      target_type: params.targetType,
      target_id: params.targetId,
      target_name: params.targetName ?? null,
      vote_type: params.voteType,
      reason: params.reason ?? null,
      detail: params.detail ?? null,
      device_id: getAnonymousDeviceId(),
    });
  } catch {
    // 靜默失敗，不影響本地使用體驗
  }
}

export async function trackUsageEvent(
  eventType: string,
  pagePath?: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from('usage_events').insert({
      device_id: getAnonymousDeviceId(),
      event_type: eventType,
      page_path: pagePath ?? (typeof window !== 'undefined' ? window.location.pathname : null),
      metadata: metadata ?? {},
    });
  } catch {
    // 靜默失敗
  }
}

interface CloudCardRow {
  card_id: string;
  name: string;
  bank: string;
  image_url?: string | null;
  base_rate?: number | null;
  overseas_base_rate?: number | null;
  plans?: string[] | null;
  plan_details?: PlanInfo[] | null;
  rewards?: CardReward[] | null;
  excluded_base_store_ids?: string[] | null;
  official_url?: string | null;
  affiliate_url?: string | null;
  updated_at?: string | null;
}

export interface CloudCardsResult {
  cards: CreditCard[];
  updatedAtMap: Record<string, { updatedAt: number; source: 'cloud' }>;
}

/**
 * 從 Supabase cards_config 讀取最新信用卡設定，並與本地 mockCards 合併覆蓋。
 * 同一 card_id 以雲端設定為準，雲端新增的卡片會一併加入列表。
 */
export async function fetchCloudCardsConfig(): Promise<CloudCardsResult | null> {
  try {
    const supabase = createClient();
    if (!supabase) return null;

    const { data, error } = await supabase
      .from('cards_config')
      .select('*')
      .eq('is_active', true);

    if (error || !data || data.length === 0) {
      return null;
    }

    const mergedMap = new Map<string, CreditCard>();
    for (const card of mockCards) {
      mergedMap.set(card.id, card);
    }

    const updatedAtMap: Record<string, { updatedAt: number; source: 'cloud' }> = {};

    for (const row of data as CloudCardRow[]) {
      const base = mergedMap.get(row.card_id);
      if (row.updated_at) {
        const ts = new Date(row.updated_at).getTime();
        if (!Number.isNaN(ts)) {
          updatedAtMap[row.card_id] = { updatedAt: ts, source: 'cloud' };
        }
      }
      mergedMap.set(row.card_id, {
        id: row.card_id,
        name: row.name || base?.name || '未命名卡片',
        bank: row.bank || base?.bank || '其他銀行',
        imageUrl: row.image_url ?? base?.imageUrl ?? '',
        baseRate: Number(row.base_rate ?? base?.baseRate ?? 1.0),
        overseasBaseRate: Number(row.overseas_base_rate ?? base?.overseasBaseRate ?? 1.0),
        plans: Array.isArray(row.plans) && row.plans.length > 0 ? row.plans : base?.plans,
        planDetails:
          Array.isArray(row.plan_details) && row.plan_details.length > 0
            ? row.plan_details
            : base?.planDetails,
        rewards: Array.isArray(row.rewards) && row.rewards.length > 0 ? row.rewards : base?.rewards || [],
        excludedBaseStoreIds:
          Array.isArray(row.excluded_base_store_ids) && row.excluded_base_store_ids.length > 0
            ? row.excluded_base_store_ids
            : base?.excludedBaseStoreIds,
        officialUrl: row.official_url ?? base?.officialUrl,
        affiliateUrl: row.affiliate_url ?? base?.affiliateUrl,
      });
    }

    return { cards: Array.from(mergedMap.values()), updatedAtMap };
  } catch {
    return null;
  }
}


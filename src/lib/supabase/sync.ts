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
}

/**
 * 從 Supabase cards_config 讀取最新信用卡設定，並與本地 mockCards 合併覆蓋。
 * 同一 card_id 以雲端設定為準，雲端新增的卡片會一併加入列表。
 */
export async function fetchCloudCardsConfig(): Promise<CreditCard[] | null> {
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

    for (const row of data as CloudCardRow[]) {
      const base = mergedMap.get(row.card_id);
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

    return Array.from(mergedMap.values());
  } catch {
    return null;
  }
}


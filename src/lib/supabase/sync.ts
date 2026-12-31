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

// ── 店家支付方式社群修訂 & 積分系統 ──────────────────────────────────────────

export interface StorePaymentSubmission {
  id: string;
  storeId: string;
  storeName: string;
  authorUserId: string;
  supportedMethods: string[]; // 包含 'cash', 'physical', 'linepay', ...
  cashOnly: boolean;
  note?: string | null;
  status: 'pending' | 'verified' | 'rejected';
  upvotesCount: number;
  downvotesCount: number;
  rewardGranted: boolean;
  createdAt: string;
  myVote?: 'accurate' | 'inaccurate' | null;
}

export interface PointsLedgerEntry {
  id: string;
  delta: number;
  reason: string;
  createdAt: string;
}

export interface MerchantPerk {
  id: string;
  storeId?: string | null;
  storeName: string;
  title: string;
  description?: string | null;
  pointsCost: number;
  stock?: number | null;
}

/**
 * 決定目前帳號針對單一店家要套用的支付方式修訂：
 * 1. 若目前登入者自己送過尚未被駁回的修訂，優先對自己帳號即時生效（即使尚在 pending）。
 * 2. 否則僅套用全站已達社群實測門檻（status === 'verified'）的修訂。
 */
export function pickEffectiveStoreSubmission(
  submissions: StorePaymentSubmission[] | undefined,
  currentUserId?: string | null
): StorePaymentSubmission | undefined {
  if (!submissions || submissions.length === 0) return undefined;
  if (currentUserId) {
    const ownActive = submissions.find(
      (s) => s.authorUserId === currentUserId && s.status !== 'rejected'
    );
    if (ownActive) return ownActive;
  }
  return submissions.find((s) => s.status === 'verified');
}

export async function fetchStorePaymentSubmissions(
  currentUserId?: string | null
): Promise<Record<string, StorePaymentSubmission[]>> {
  const result: Record<string, StorePaymentSubmission[]> = {};
  try {
    const supabase = createClient();
    if (!supabase) return result;

    const { data, error } = await supabase
      .from('store_payment_submissions')
      .select('*')
      .neq('status', 'rejected')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error || !data) return result;

    const myVotesMap: Record<string, 'accurate' | 'inaccurate'> = {};
    if (currentUserId && data.length > 0) {
      const subIds = data.map((r: { id: string }) => r.id);
      const { data: votesData } = await supabase
        .from('submission_votes')
        .select('submission_id, vote')
        .eq('voter_user_id', currentUserId)
        .in('submission_id', subIds);

      if (votesData) {
        for (const v of votesData as Array<{ submission_id: string; vote: 'accurate' | 'inaccurate' }>) {
          myVotesMap[v.submission_id] = v.vote;
        }
      }
    }

    for (const row of data as Array<{
      id: string;
      store_id: string;
      store_name: string;
      author_user_id: string;
      supported_methods: string[];
      cash_only: boolean;
      note?: string | null;
      status: 'pending' | 'verified' | 'rejected';
      upvotes_count: number;
      downvotes_count: number;
      reward_granted: boolean;
      created_at: string;
    }>) {
      const entry: StorePaymentSubmission = {
        id: row.id,
        storeId: row.store_id,
        storeName: row.store_name,
        authorUserId: row.author_user_id,
        supportedMethods: Array.isArray(row.supported_methods) ? row.supported_methods : [],
        cashOnly: Boolean(row.cash_only),
        note: row.note,
        status: row.status,
        upvotesCount: row.upvotes_count || 0,
        downvotesCount: row.downvotes_count || 0,
        rewardGranted: Boolean(row.reward_granted),
        createdAt: row.created_at,
        myVote: myVotesMap[row.id] ?? null,
      };
      if (!result[entry.storeId]) result[entry.storeId] = [];
      result[entry.storeId].push(entry);
    }
    return result;
  } catch {
    return result;
  }
}

export async function submitStorePaymentRevision(params: {
  storeId: string;
  storeName: string;
  authorUserId: string;
  supportedMethods: string[];
  cashOnly: boolean;
  note?: string;
}): Promise<{ ok: boolean; error?: string; submission?: StorePaymentSubmission }> {
  try {
    const supabase = createClient();
    if (!supabase) return { ok: false, error: '尚未設定雲端資料庫連線' };

    const { data, error } = await supabase
      .from('store_payment_submissions')
      .insert({
        store_id: params.storeId,
        store_name: params.storeName,
        author_user_id: params.authorUserId,
        supported_methods: params.supportedMethods,
        cash_only: params.cashOnly,
        note: params.note?.trim() || null,
      })
      .select()
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message || '送出修訂失敗，請確認已執行最新 schema.sql' };
    }

    return {
      ok: true,
      submission: {
        id: data.id,
        storeId: data.store_id,
        storeName: data.store_name,
        authorUserId: data.author_user_id,
        supportedMethods: Array.isArray(data.supported_methods) ? data.supported_methods : params.supportedMethods,
        cashOnly: Boolean(data.cash_only),
        note: data.note,
        status: data.status,
        upvotesCount: data.upvotes_count || 0,
        downvotesCount: data.downvotes_count || 0,
        rewardGranted: Boolean(data.reward_granted),
        createdAt: data.created_at,
        myVote: null,
      },
    };
  } catch {
    return { ok: false, error: '網路連線失敗' };
  }
}

export async function voteStorePaymentSubmission(params: {
  submissionId: string;
  voterUserId: string;
  vote: 'accurate' | 'inaccurate';
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const supabase = createClient();
    if (!supabase) return { ok: false, error: '尚未設定雲端資料庫連線' };

    const { error } = await supabase.from('submission_votes').upsert(
      {
        submission_id: params.submissionId,
        voter_user_id: params.voterUserId,
        vote: params.vote,
      },
      { onConflict: 'submission_id,voter_user_id' }
    );

    if (error) {
      return {
        ok: false,
        error: error.message.includes('policy')
          ? '不能對自己提交的修訂投票'
          : error.message,
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: '投票失敗，請稍後再試' };
  }
}

export async function fetchUserPointsSummary(userId: string): Promise<{
  totalPoints: number;
  ledger: PointsLedgerEntry[];
}> {
  try {
    const supabase = createClient();
    if (!supabase) return { totalPoints: 0, ledger: [] };

    const { data, error } = await supabase
      .from('user_points_ledger')
      .select('id, delta, reason, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error || !data) return { totalPoints: 0, ledger: [] };

    const ledger: PointsLedgerEntry[] = (
      data as Array<{ id: string; delta: number; reason: string; created_at: string }>
    ).map((row) => ({
      id: row.id,
      delta: row.delta,
      reason: row.reason,
      createdAt: row.created_at,
    }));

    const totalPoints = ledger.reduce((sum, item) => sum + item.delta, 0);
    return { totalPoints, ledger };
  } catch {
    return { totalPoints: 0, ledger: [] };
  }
}

export async function fetchMerchantPerksList(): Promise<MerchantPerk[]> {
  try {
    const supabase = createClient();
    if (!supabase) return [];

    const { data, error } = await supabase
      .from('merchant_perks')
      .select('id, store_id, store_name, title, description, points_cost, stock')
      .eq('is_active', true)
      .order('points_cost', { ascending: true });

    if (error || !data) return [];

    return (
      data as Array<{
        id: string;
        store_id?: string | null;
        store_name: string;
        title: string;
        description?: string | null;
        points_cost: number;
        stock?: number | null;
      }>
    ).map((row) => ({
      id: row.id,
      storeId: row.store_id,
      storeName: row.store_name,
      title: row.title,
      description: row.description,
      pointsCost: row.points_cost,
      stock: row.stock,
    }));
  } catch {
    return [];
  }
}

export async function redeemMerchantPerk(perkId: string): Promise<{
  ok: boolean;
  redeemCode?: string;
  balance?: number;
  error?: string;
}> {
  try {
    const supabase = createClient();
    if (!supabase) return { ok: false, error: '尚未設定雲端資料庫連線' };

    const { data, error } = await supabase.rpc('redeem_merchant_perk', {
      p_perk_id: perkId,
    });

    if (error) return { ok: false, error: error.message };
    const res = data as { ok?: boolean; redeem_code?: string; balance?: number; error?: string } | null;
    if (!res?.ok) {
      return { ok: false, error: res?.error || '兌換失敗' };
    }
    return { ok: true, redeemCode: res.redeem_code, balance: res.balance };
  } catch {
    return { ok: false, error: '兌換失敗，請稍後再試' };
  }
}

/**
 * 將店家基本資訊寫入 Supabase cached_stores，減少後續重複呼叫 Google Maps Places API。
 */
export async function upsertCachedStoreToSupabase(store: {
  id: string;
  name: string;
  category: string;
  lat?: number;
  lng?: number;
}): Promise<void> {
  if (typeof store.lat !== 'number' || typeof store.lng !== 'number') return;
  try {
    const supabase = createClient();
    if (!supabase) return;
    const gridKey = `${store.lat.toFixed(3)}:${store.lng.toFixed(3)}`;
    await supabase.from('cached_stores').upsert(
      {
        id: store.id,
        name: store.name,
        category: store.category || '一般店家',
        lat: store.lat,
        lng: store.lng,
        grid_key: gridKey,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // 靜默忽略，不影響主流程
  }
}


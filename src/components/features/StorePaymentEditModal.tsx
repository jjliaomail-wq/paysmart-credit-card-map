'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  X,
  Check,
  Banknote,
  CreditCard,
  ThumbsUp,
  ThumbsDown,
  Award,
  LogIn,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { mobilePayments, Store } from '@/data/mockData';
import { useCardStore } from '@/store/useCardStore';
import {
  submitStorePaymentRevision,
  voteStorePaymentSubmission,
  upsertCachedStoreToSupabase,
  StorePaymentSubmission,
} from '@/lib/supabase/sync';

interface StorePaymentEditModalProps {
  store: (Pick<Store, 'id' | 'name' | 'category'> & { lat?: number; lng?: number }) | null;
  onClose: () => void;
}

const CASH_OPTION = { id: 'cash', name: '💵 現金' };

export function StorePaymentEditModal({ store, onClose }: StorePaymentEditModalProps) {
  const authUser = useCardStore((s) => s.authUser);
  const customPaymentMethods = useCardStore((s) => s.customPaymentMethods);
  const storeSubmissions = useCardStore((s) => s.storeSubmissions);
  const fetchStoreSubmissions = useCardStore((s) => s.fetchStoreSubmissions);
  const fetchUserPoints = useCardStore((s) => s.fetchUserPoints);

  const submissions: StorePaymentSubmission[] = useMemo(() => {
    if (!store) return [];
    return storeSubmissions[store.id] || [];
  }, [store, storeSubmissions]);

  const latestVerified = useMemo(
    () => submissions.find((s) => s.status === 'verified'),
    [submissions]
  );

  const allMethodOptions = useMemo(() => {
    const base = [
      CASH_OPTION,
      { id: 'physical', name: '💳 實體信用卡' },
      ...mobilePayments.filter((m) => m.id !== 'physical'),
      ...customPaymentMethods,
    ];
    const seen = new Set<string>();
    return base.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [customPaymentMethods]);

  const [selectedMethods, setSelectedMethods] = useState<string[]>(() =>
    latestVerified?.supportedMethods?.length
      ? latestVerified.supportedMethods
      : ['cash', 'physical']
  );
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!store) return null;

  const isCashOnly = selectedMethods.length === 1 && selectedMethods[0] === 'cash';

  const toggleMethod = (id: string) => {
    setSelectedMethods((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  };

  const handleSetCashOnly = () => {
    setSelectedMethods(['cash']);
  };

  const getMethodLabel = (id: string) => {
    return allMethodOptions.find((m) => m.id === id)?.name || id;
  };

  const handleSubmitRevision = async () => {
    if (!authUser) return;
    if (selectedMethods.length === 0) {
      setFeedbackMsg({ type: 'err', text: '請至少勾選一種支付方式（例如現金或實體卡）' });
      return;
    }

    setSubmitting(true);
    setFeedbackMsg(null);
    const res = await submitStorePaymentRevision({
      storeId: store.id,
      storeName: store.name,
      authorUserId: authUser.id,
      supportedMethods: selectedMethods,
      cashOnly: isCashOnly,
      note,
    });
    setSubmitting(false);

    if (!res.ok) {
      setFeedbackMsg({ type: 'err', text: res.error || '送出失敗' });
      return;
    }

    setNote('');
    setFeedbackMsg({
      type: 'ok',
      text: '已送出修訂！經 2~3 位網友實測回饋正確後，將自動生效並發放 +10 積分給您。',
    });
    void upsertCachedStoreToSupabase(store);
    await fetchStoreSubmissions();
  };

  const handleVote = async (subId: string, vote: 'accurate' | 'inaccurate') => {
    if (!authUser) {
      setFeedbackMsg({ type: 'err', text: '請先登入後再進行實測回饋' });
      return;
    }
    setVotingId(subId);
    setFeedbackMsg(null);
    const res = await voteStorePaymentSubmission({
      submissionId: subId,
      voterUserId: authUser.id,
      vote,
    });
    setVotingId(null);

    if (!res.ok) {
      setFeedbackMsg({ type: 'err', text: res.error || '投票失敗' });
      return;
    }

    setFeedbackMsg({
      type: 'ok',
      text:
        vote === 'accurate'
          ? '感謝實測回饋！當該筆修訂達標採納時，您也可獲得 +2 驗證積分。'
          : '已記錄您的回饋，感謝協助維持資訊準確！',
    });
    await Promise.all([fetchStoreSubmissions(), fetchUserPoints()]);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-background border border-border w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-border bg-card/50">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                修訂店家支付方式
              </span>
              {store.category && (
                <span className="text-[11px] text-muted-foreground">{store.category}</span>
              )}
            </div>
            <h3 className="text-lg font-bold text-foreground truncate mt-1">{store.name}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label="關閉"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* 積分說明橫幅 */}
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5">
            <Award className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              登入後可修訂店家實際支援的支付方式。經 <strong>2～3 位</strong> 網友實測正確後即生效，原修訂者可獲得 <strong>+10 積分</strong>（前 3 位驗證者各 <strong>+2 積分</strong>），未來可用積分兌換合作店家回饋！
            </p>
          </div>

          {feedbackMsg && (
            <div
              className={`p-3 rounded-xl text-xs font-medium border ${
                feedbackMsg.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-destructive/10 border-destructive/30 text-destructive'
              }`}
            >
              {feedbackMsg.text}
            </div>
          )}

          {/* 社群現有修訂與實測投票 */}
          {submissions.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                社群回報紀錄 ({submissions.length})
              </h4>
              {submissions.map((sub) => {
                const isOwn = authUser?.id === sub.authorUserId;
                return (
                  <div
                    key={sub.id}
                    className={`p-3 rounded-2xl border space-y-2 ${
                      sub.status === 'verified'
                        ? 'bg-emerald-500/5 border-emerald-500/30'
                        : 'bg-card border-border'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          sub.status === 'verified'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {sub.status === 'verified' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            已採納生效
                          </>
                        ) : (
                          <>
                            <Clock className="w-3 h-3" />
                            待實測驗證（{sub.upvotesCount}/2）
                          </>
                        )}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(sub.createdAt).toLocaleDateString('zh-TW')}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {sub.cashOnly ? (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-200">
                          💵 僅收現金
                        </span>
                      ) : (
                        sub.supportedMethods.map((m) => (
                          <span
                            key={m}
                            className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-muted text-foreground"
                          >
                            {getMethodLabel(m)}
                          </span>
                        ))
                      )}
                    </div>

                    {sub.note && (
                      <p className="text-xs text-muted-foreground bg-muted/40 px-2.5 py-1.5 rounded-lg">
                        備註：{sub.note}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-1 border-t border-border/50">
                      {isOwn ? (
                        <span className="text-[11px] text-primary font-medium">
                          這是您提交的修訂（等待其他網友實測）
                        </span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={votingId === sub.id}
                            onClick={() => handleVote(sub.id, 'accurate')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                              sub.myVote === 'accurate'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-background border-border hover:bg-emerald-500/10 hover:text-emerald-700'
                            }`}
                          >
                            <ThumbsUp className="w-3 h-3" />
                            實測正確 ({sub.upvotesCount})
                          </button>
                          <button
                            type="button"
                            disabled={votingId === sub.id}
                            onClick={() => handleVote(sub.id, 'inaccurate')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                              sub.myVote === 'inaccurate'
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-background border-border hover:bg-rose-500/10 hover:text-rose-700'
                            }`}
                          >
                            <ThumbsDown className="w-3 h-3" />
                            有誤 ({sub.downvotesCount})
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 新增修訂表單 */}
          {!authUser ? (
            <div className="p-4 rounded-2xl border border-dashed border-primary/40 bg-primary/5 text-center space-y-2.5">
              <p className="text-sm font-bold text-foreground">登入後即可修訂此店支付方式</p>
              <p className="text-xs text-muted-foreground">
                登入帳號後可勾選該店支援的支付工具（包含現金）並參與實測累積積分。
              </p>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90"
              >
                <LogIn className="w-3.5 h-3.5" />
                前往登入 / 註冊
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-primary" />
                  提交新的支付方式修訂
                </h4>
                <button
                  type="button"
                  onClick={handleSetCashOnly}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                    isCashOnly
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                  }`}
                >
                  <Banknote className="w-3 h-3" />
                  僅收現金
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {allMethodOptions.map((opt) => {
                  const checked = selectedMethods.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleMethod(opt.id)}
                      className={`flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border text-left transition-all ${
                        checked
                          ? 'bg-primary/10 border-primary text-primary font-bold shadow-2xs'
                          : 'bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40'
                      }`}
                    >
                      <span className="truncate">{opt.name}</span>
                      {checked && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  補充備註（選填）
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="例：僅限櫃檯結帳、自助點餐機不支援行動支付"
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>

              <button
                type="button"
                disabled={submitting || selectedMethods.length === 0}
                onClick={handleSubmitRevision}
                className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center justify-center gap-2"
              >
                <CreditCard className="w-4 h-4" />
                {submitting ? '送出中...' : '送出支付方式修訂'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


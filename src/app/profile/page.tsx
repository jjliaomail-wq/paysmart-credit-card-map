"use client";

import { useEffect, useState } from "react";
import { useCardStore } from "@/store/useCardStore";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchMerchantPerksList, redeemMerchantPerk, MerchantPerk } from "@/lib/supabase/sync";
import { AI_PROVIDER_LIST, AI_PROVIDER_PRESETS, AiProviderId } from "@/lib/aiProviders";
import { NATIONALITY_OPTIONS } from "@/utils/storeLocalization";
import {
  ArrowLeft,
  Key,
  Globe2,
  CreditCard,
  ShieldCheck,
  AlertTriangle,
  Check,
  ExternalLink,
  Sparkles,
  MapPin,
  Eye,
  EyeOff,
  CheckCircle2,
  RefreshCw,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  User,
  Award,
  Gift
} from "lucide-react";
import Link from "next/link";

export default function ProfilePage() {
  const {
    userNationality,
    setUserNationality,
    geminiApiKey,
    setGeminiApiKey,
    aiProvider,
    setAiProvider,
    aiModel,
    setAiModel,
    aiBaseUrl,
    setAiBaseUrl,
    googleMapsApiKey,
    setGoogleMapsApiKey,
    geminiQuotaExceeded,
    setGeminiQuotaExceeded,
    googleMapsQuotaExceeded,
    setGoogleMapsQuotaExceeded,
    ownedCardIds,
    ownedPaymentMethods,
    showFeedbackUI,
    setShowFeedbackUI,
    searchRadius,
    setSearchRadius,
    searchResultLimit,
    setSearchResultLimit,
    manualFloor,
    setManualFloor,
    authUser,
    syncStatus,
    lastSyncedAt,
    syncError,
    syncWithCloud,
    userPoints,
    pointsLedger,
    fetchUserPoints,
  } = useCardStore();

  const [perks, setPerks] = useState<MerchantPerk[]>([]);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [redeemNotice, setRedeemNotice] = useState<string | null>(null);

  useEffect(() => {
    void fetchMerchantPerksList().then(setPerks);
    if (authUser) {
      void fetchUserPoints();
    }
  }, [authUser, fetchUserPoints]);

  const supabaseReady = isSupabaseConfigured();
  const [inputGeminiKey, setInputGeminiKey] = useState(geminiApiKey || "");
  const [inputAiProvider, setInputAiProvider] = useState<AiProviderId>(aiProvider || "gemini");
  const [inputAiModel, setInputAiModel] = useState(aiModel || "");
  const [inputAiBaseUrl, setInputAiBaseUrl] = useState(aiBaseUrl || "");
  const [inputMapsKey, setInputMapsKey] = useState(googleMapsApiKey || "");
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showMapsKey, setShowMapsKey] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [testingGemini, setTestingGemini] = useState(false);
  const [geminiTestMsg, setGeminiTestMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [testingMaps, setTestingMaps] = useState(false);
  const [mapsTestMsg, setMapsTestMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [sendingReset, setSendingReset] = useState(false);

  const handleSendPasswordReset = async () => {
    if (!authUser?.email) {
      triggerSavedNotice("目前帳號沒有綁定 Email，無法寄送重設密碼信");
      return;
    }
    const supabase = createClient();
    if (!supabase) return;
    setSendingReset(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(authUser.email, {
        redirectTo: `${window.location.origin}/login?mode=reset`,
      });
      if (error) {
        triggerSavedNotice(`寄送失敗：${error.message}`);
        return;
      }
      triggerSavedNotice(`已寄送重設密碼信至 ${authUser.email}，請前往信箱點擊連結更新密碼`);
    } catch {
      triggerSavedNotice("寄送失敗，請稍後再試");
    } finally {
      setSendingReset(false);
    }
  };

  const handleLogout = async () => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    triggerSavedNotice("已登出帳號，目前切換為本機模式（設定仍保留於本機）");
  };

  const handleSyncNow = async () => {
    await syncWithCloud('auto');
    if (useCardStore.getState().syncStatus === 'synced') {
      triggerSavedNotice("已與雲端完成跨平台設定同步！");
    }
  };

  const handleSaveGeminiKey = () => {
    const trimmed = inputGeminiKey.trim();
    setAiProvider(inputAiProvider);
    setAiModel(inputAiModel.trim());
    setAiBaseUrl(inputAiBaseUrl.trim());
    setGeminiApiKey(trimmed || null);
    setGeminiQuotaExceeded(false);
    const label = AI_PROVIDER_PRESETS[inputAiProvider]?.label || "AI";
    triggerSavedNotice(`${label} 設定與金鑰已儲存！`);
  };

  const handleSaveMapsKey = () => {
    const trimmed = inputMapsKey.trim();
    setGoogleMapsApiKey(trimmed || null);
    setGoogleMapsQuotaExceeded(false);
    triggerSavedNotice("Google Maps API 金鑰已儲存！");
  };

  const handleTestGemini = async () => {
    const keyToTest = inputGeminiKey.trim() || geminiApiKey;
    if (!keyToTest) {
      setGeminiTestMsg({ type: 'error', text: '請先輸入 AI API 金鑰' });
      return;
    }
    setTestingGemini(true);
    setGeminiTestMsg(null);
    try {
      const res = await fetch('/api/search-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'CUBE卡',
          bank: '國泰世華',
          apiKey: keyToTest,
          provider: inputAiProvider,
          model: inputAiModel.trim() || undefined,
          baseUrl: inputAiBaseUrl.trim() || undefined,
        })
      });
      const data = await res.json();
      if (res.ok) {
        setGeminiTestMsg({ type: 'success', text: `✅ ${AI_PROVIDER_PRESETS[inputAiProvider].label} 連線成功！金鑰正常可用` });
        setGeminiQuotaExceeded(false);
      } else {
        if (data.isQuotaExceeded || res.status === 429) {
          setGeminiTestMsg({ type: 'error', text: '⚠️ 金鑰已達調用配額上限！' });
          setGeminiQuotaExceeded(true);
        } else {
          setGeminiTestMsg({ type: 'error', text: data.error || '連線測試失敗' });
        }
      }
    } catch {
      setGeminiTestMsg({ type: 'error', text: '網路錯誤或金鑰無效' });
    } finally {
      setTestingGemini(false);
    }
  };

  const handleTestMaps = async () => {
    const keyToTest = inputMapsKey.trim() || googleMapsApiKey;
    if (!keyToTest) {
      setMapsTestMsg({ type: 'error', text: '請先輸入 Google Maps API 金鑰' });
      return;
    }
    setTestingMaps(true);
    setMapsTestMsg(null);
    try {
      // 用台北101座標測試 Places API
      const res = await fetch(
        `/api/places?lat=25.0339&lng=121.5619&radius=200&apiKey=${encodeURIComponent(keyToTest)}&lang=zh-TW`
      );
      const data = await res.json();
      if (res.ok) {
        setMapsTestMsg({ type: 'success', text: `✅ 連線成功！找到 ${data.stores?.length ?? 0} 個附近店家` });
        setGoogleMapsQuotaExceeded(false);
      } else {
        if (data.isQuotaExceeded || res.status === 429) {
          setMapsTestMsg({ type: 'error', text: '⚠️ 金鑰已達調用配額上限！' });
          setGoogleMapsQuotaExceeded(true);
        } else {
          const rawErr = data.error || '連線測試失敗，請確認金鑰是否正確';
          const friendly = rawErr.toLowerCase().includes('not enabled') || rawErr.includes('403')
            ? '這組 Google Maps 金鑰沒有權限，請到 Google Cloud Console 確認已開啟「Places API (New)」與「Maps JavaScript API」，並檢查是否被網域限制擋住。'
            : rawErr;
          setMapsTestMsg({ type: 'error', text: friendly });
        }
      }
    } catch {
      setMapsTestMsg({ type: 'error', text: '網路錯誤或金鑰無效' });
    } finally {
      setTestingMaps(false);
    }
  };

  const triggerSavedNotice = (msg: string) => {
    setSaveStatus(msg);
    setTimeout(() => setSaveStatus(null), 3000);
  };


  return (
    <div className="flex flex-col min-h-screen px-4 pt-8 pb-24 md:pb-12 bg-background max-w-5xl mx-auto">
      {/* 頂部導航 */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <Link href="/" className="p-2 -ml-2 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-6 h-6" />
          </Link>
          <h1 className="text-2xl font-bold ml-2">個人設定 (我的)</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs bg-primary/10 text-primary font-bold px-2.5 py-1 rounded-full">
            {NATIONALITY_OPTIONS.find(opt => opt.code === userNationality)?.flag || '🇹🇼'}{' '}
            {NATIONALITY_OPTIONS.find(opt => opt.code === userNationality)?.name || '繁體中文'}
          </span>
        </div>
      </div>

      {/* 儲存成功提示浮條 */}
      {saveStatus && (
        <div className="mb-6 p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center gap-2 text-sm font-medium animate-in fade-in duration-200">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{saveStatus}</span>
        </div>
      )}

      {/* 配額上限全域重要警告 (如果有任何金鑰超額) */}
      {(geminiQuotaExceeded || googleMapsQuotaExceeded) && (
        <div className="mb-6 p-4 bg-amber-500/15 border-2 border-amber-500/40 rounded-2xl animate-pulse">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-amber-800 dark:text-amber-200 text-base">API 金鑰配額已達調用上限！</h3>
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-1 leading-relaxed">
                系統偵測到您的 {geminiQuotaExceeded && '【Gemini API】'} {googleMapsQuotaExceeded && '【Google Maps API】'} 已達到官方免費或付費額度上限 (Quota Exceeded / 429)。請在下方更新為新的金鑰以恢復正常功能！
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 0. 帳號與跨平台同步 (選用登入) */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm mb-6">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            {authUser ? (
              <Cloud className="w-5 h-5 text-emerald-500" />
            ) : (
              <CloudOff className="w-5 h-5 text-muted-foreground" />
            )}
            <h2 className="font-bold text-lg">帳號與跨平台同步</h2>
          </div>
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
              authUser
                ? syncStatus === 'error'
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            {authUser
              ? syncStatus === 'syncing'
                ? '同步中...'
                : syncStatus === 'error'
                ? '同步失敗'
                : '雲端同步已啟用'
              : '本機模式（未登入）'}
          </span>
        </div>

        {authUser ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-muted/50 border border-border/60">
              <User className="w-4 h-4 text-primary flex-shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">目前登入帳號</p>
                <p className="text-sm font-bold text-foreground truncate">{authUser.email || authUser.id}</p>
              </div>
              {lastSyncedAt && (
                <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                  上次同步：{new Date(lastSyncedAt).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>

            {syncError && (
              <p className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-xl px-3 py-2">
                同步錯誤：{syncError}
              </p>
            )}

            <p className="text-xs text-muted-foreground leading-relaxed">
              您的信用卡、支付方式、語系與搜尋偏好已自動同步，於其他裝置登入相同帳號即可套用相同設定。
            </p>
            <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2 leading-relaxed">
              安全提醒：為避免金鑰外洩風險，個人 API Key（Gemini / Google Maps）僅儲存在本機瀏覽器、不會上傳至雲端；切換或轉移到新裝置時，請於下方重新輸入您的金鑰。
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSyncNow}
                disabled={syncStatus === 'syncing'}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary/10 text-primary hover:bg-primary/15 text-xs font-bold transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                立即同步
              </button>
              {authUser.email && (
                <button
                  type="button"
                  onClick={handleSendPasswordReset}
                  disabled={sendingReset}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border hover:bg-muted text-xs font-bold text-foreground transition-colors disabled:opacity-50"
                >
                  <Key className="w-3.5 h-3.5 text-primary" />
                  {sendingReset ? '寄送中...' : '重設密碼（寄信至信箱）'}
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border hover:bg-muted text-xs font-bold text-muted-foreground hover:text-foreground transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                登出（改用本機模式）
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground leading-relaxed">
              您可以選擇不登入直接使用（設定僅保存在目前瀏覽器）；若登入帳號，系統會自動將您的卡片、支付方式與搜尋偏好同步至雲端，跨手機與電腦皆可使用相同設定（API 金鑰基於安全僅保留於各裝置本機，轉移裝置時需自行重新設定）。
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition-opacity"
              >
                <LogIn className="w-3.5 h-3.5" />
                登入 / 註冊以跨平台同步
              </Link>
              <Link
                href="/login?mode=forgot"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border hover:bg-muted text-xs font-bold text-foreground transition-colors"
              >
                <Key className="w-3.5 h-3.5 text-primary" />
                忘記密碼
              </Link>
              {!supabaseReady && (
                <span className="text-[11px] text-amber-600 dark:text-amber-400">
                  （需先設定 Supabase 環境變數）
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 0.5 貢獻積分與店家回饋兌換 */}
      <div id="points" className="bg-card border border-border rounded-2xl p-5 shadow-sm mb-6">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            <h2 className="font-bold text-lg">貢獻積分與店家回饋</h2>
          </div>
          {authUser && (
            <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-extrabold">
              目前累積：{userPoints} 積分
            </span>
          )}
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed mb-4">
          登入後於首頁或地圖點擊任一「店家名稱」即可修訂該店實際支援的支付方式（含現金）。經 <strong>2～3 位</strong>網友實測正確後，原修訂者可獲得 <strong>+10 積分</strong>（前 3 位驗證者各 <strong>+2 積分</strong>），未來可用積分兌換合作店家優惠！
        </p>

        {redeemNotice && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
            {redeemNotice}
          </div>
        )}

        {authUser && pointsLedger.length > 0 && (
          <div className="mb-4 space-y-1.5">
            <h3 className="text-xs font-bold text-muted-foreground">近期積分紀錄</h3>
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
              {pointsLedger.slice(0, 8).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-muted/40 border border-border/50 text-xs"
                >
                  <span className="truncate text-foreground">{item.reason}</span>
                  <span
                    className={`font-extrabold whitespace-nowrap ${
                      item.delta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {item.delta >= 0 ? `+${item.delta}` : item.delta}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <h3 className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
            <Gift className="w-3.5 h-3.5 text-primary" />
            合作店家積分兌換
          </h3>
          {perks.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {perks.map((perk) => (
                <div
                  key={perk.id}
                  className="p-3 rounded-xl border border-border bg-background flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">{perk.storeName}</p>
                    <p className="text-xs text-primary font-medium truncate">{perk.title}</p>
                    {perk.description && (
                      <p className="text-[11px] text-muted-foreground truncate">{perk.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!authUser || redeemingId === perk.id || userPoints < perk.pointsCost}
                    onClick={async () => {
                      setRedeemingId(perk.id);
                      const res = await redeemMerchantPerk(perk.id);
                      setRedeemingId(null);
                      if (res.ok) {
                        setRedeemNotice(`兌換成功！核銷碼：${res.redeemCode}`);
                        await fetchUserPoints();
                      } else {
                        setRedeemNotice(res.error || '兌換失敗');
                      }
                    }}
                    className="flex-shrink-0 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold disabled:opacity-40"
                  >
                    {perk.pointsCost} 分兌換
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-muted/40 border border-dashed border-border text-xs text-muted-foreground">
              合作店家優惠即將陸續上架，現在即可透過修訂與實測店家支付方式先累積積分！
            </div>
          )}
        </div>
      </div>

      {/* 1. 客戶國籍與語系設定 */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm mb-6">
        <div className="flex items-center gap-2 mb-2">
          <Globe2 className="w-5 h-5 text-primary" />
          <h2 className="font-bold text-lg">所在國籍與店家語系</h2>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          店家名稱、類別與優惠推薦將自動依照您的所在國籍與語系進行在地化呈現。目前系統預設為「繁體中文 (台灣)」。
        </p>

        {/* 國籍選項卡片 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
          {NATIONALITY_OPTIONS.map((opt) => {
            const isSelected = userNationality === opt.code;
            return (
              <button
                key={opt.code}
                onClick={() => {
                  setUserNationality(opt.code);
                  triggerSavedNotice(`語系已切換為：${opt.name}`);
                }}
                className={`flex items-center justify-between p-3.5 rounded-xl border text-left transition-all ${isSelected
                    ? "border-primary bg-primary/10 shadow-sm ring-1 ring-primary/40"
                    : "border-border bg-background hover:bg-muted/40"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{opt.flag}</span>
                  <div>
                    <div className="font-bold text-sm text-foreground">{opt.name}</div>
                    <div className="text-xs text-muted-foreground">{opt.country}</div>
                  </div>
                </div>
                {isSelected && (
                  <div className="w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

      </div>

      {/* 1.5 評價與回報顯示設定 */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm mb-6">
        <label className="flex items-start justify-between gap-4 cursor-pointer">
          <div>
            <h2 className="font-bold text-base text-foreground">顯示店家與支付評價 / 回報</h2>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              勾選後，會在店名後方顯示「店家評價」星等，並在每張推薦卡片顯示讚 / 回報與社群票數比例；取消勾選可隱藏評價介面。
            </p>
          </div>
          <input
            type="checkbox"
            checked={showFeedbackUI}
            onChange={(e) => {
              setShowFeedbackUI(e.target.checked);
              triggerSavedNotice(e.target.checked ? "已顯示評價與回報功能" : "已隱藏評價與回報功能");
            }}
            className="w-5 h-5 mt-1 accent-primary rounded cursor-pointer flex-shrink-0"
          />
        </label>
      </div>

      {/* 1.6 搜尋範圍、店家數量與定位高度設定 */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm mb-6 space-y-5">
        <div>
          <h2 className="font-bold text-base text-foreground">附近搜尋範圍、數量與定位高度</h2>
          <p className="text-xs text-muted-foreground mt-1">
            自訂首頁與附近地圖抓取店家的半徑、顯示家數，以及所在樓層高度（支援一般所有店家）。
          </p>
        </div>

        {/* 搜尋半徑 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-foreground">搜尋周圍範圍</span>
            <span className="text-primary font-bold">
              {searchRadius >= 1000 ? `${(searchRadius / 1000).toFixed(1)} 公里` : `${searchRadius} 公尺`}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[200, 500, 1000, 1500, 2000].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setSearchRadius(r);
                  triggerSavedNotice(`搜尋範圍已設為 ${r >= 1000 ? `${r / 1000} 公里` : `${r} 公尺`}`);
                }}
                className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                  searchRadius === r
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-background border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {r >= 1000 ? `${r / 1000}km` : `${r}m`}
              </button>
            ))}
          </div>
        </div>

        {/* 顯示店家數量 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-foreground">顯示最近店家數量</span>
            <span className="text-primary font-bold">{searchResultLimit} 家（同距離一併顯示）</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[5, 10, 15, 20].map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => {
                  setSearchResultLimit(cnt);
                  triggerSavedNotice(`顯示數量已設為最近 ${cnt} 家`);
                }}
                className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                  searchResultLimit === cnt
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-background border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {cnt} 家
              </button>
            ))}
          </div>
        </div>

        {/* 定位高度 / 樓層 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-foreground">定位高度（樓層）</span>
            <span className="text-primary font-bold">
              {manualFloor === null
                ? "自動（GPS 高程）"
                : manualFloor < 0
                  ? `手動 B${Math.abs(manualFloor)}`
                  : `手動 ${manualFloor}F`}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setManualFloor(null);
                triggerSavedNotice("已切換為自動 GPS 高度推算");
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                manualFloor === null
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : "bg-background border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              自動
            </button>
            {[-2, -1, 1, 2, 3, 5, 8].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setManualFloor(f);
                  triggerSavedNotice(`已設定高度為 ${f < 0 ? `B${Math.abs(f)}` : `${f}F`}`);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  manualFloor === f
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-background border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {f < 0 ? `B${Math.abs(f)}` : `${f}F`}
              </button>
            ))}
            <div className="flex items-center gap-1 ml-auto">
              <button
                type="button"
                onClick={() => {
                  const next = (manualFloor ?? 1) - 1;
                  setManualFloor(next === 0 ? -1 : next);
                }}
                className="w-7 h-7 rounded-lg border border-border bg-background font-bold text-sm hover:bg-muted"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = (manualFloor ?? 1) + 1;
                  setManualFloor(next === 0 ? 1 : next);
                }}
                className="w-7 h-7 rounded-lg border border-border bg-background font-bold text-sm hover:bg-muted"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. AI 智慧搜尋 API 金鑰設定（支援多家模型） */}
      <div className={`bg-card border rounded-2xl p-5 shadow-sm mb-6 transition-all ${geminiQuotaExceeded ? "border-amber-500 ring-2 ring-amber-500/20" : "border-border"
        }`}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-500" />
            <h2 className="font-bold text-lg">AI 智慧搜尋 API（支援多家模型）</h2>
          </div>
          {geminiQuotaExceeded && (
            <span className="text-[11px] bg-amber-500/20 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> 已達配額上限
            </span>
          )}
        </div>
        <div className="mb-3 p-3 bg-muted/40 border border-border/60 rounded-xl text-xs text-muted-foreground space-y-1 leading-relaxed">
          <p><strong className="text-foreground">💡 這個 API 是做什麼的？</strong></p>
          <p>• 用來「AI 搜尋新信用卡」與「按倒讚時自動重查最新回饋」，可自由選擇 Google Gemini、OpenAI、Claude、Groq、OpenRouter 或 DeepSeek／Ollama 等自訂端點。</p>
          <p>• <strong className="text-foreground">不填也不影響</strong>首頁定位推薦、地圖搜尋跟手動記卡。</p>
          <p>• 金鑰只會存在您的裝置瀏覽器裡，不會上傳雲端。</p>
        </div>

        {geminiQuotaExceeded && (
          <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl mb-3 text-xs text-amber-700 dark:text-amber-300 font-medium">
            ⚠️ 提醒：您目前的 AI API 金鑰已達調用上限 (Quota Exceeded)，可更換金鑰或切換其他家 AI 供應商！
          </div>
        )}

        {/* 選擇 AI 供應商 */}
        <div className="mb-3">
          <label className="block text-xs font-bold text-foreground mb-1.5">AI 供應商</label>
          <select
            value={inputAiProvider}
            onChange={(e) => {
              const next = e.target.value as AiProviderId;
              setInputAiProvider(next);
              setGeminiTestMsg(null);
            }}
            className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            {AI_PROVIDER_LIST.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-muted-foreground mt-1">
            {AI_PROVIDER_PRESETS[inputAiProvider].hint}
          </p>
        </div>

        {/* 自訂端點 URL（僅 custom 顯示） */}
        {inputAiProvider === "custom" && (
          <div className="mb-3">
            <label className="block text-xs font-bold text-foreground mb-1.5">API Base URL（OpenAI 相容）</label>
            <input
              type="url"
              value={inputAiBaseUrl}
              onChange={(e) => setInputAiBaseUrl(e.target.value)}
              placeholder={AI_PROVIDER_PRESETS.custom.defaultBaseUrl}
              className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        )}

        {/* 模型名稱（選填，留空使用預設） */}
        {inputAiProvider !== "gemini" && (
          <div className="mb-3">
            <label className="block text-xs font-bold text-foreground mb-1.5">
              模型名稱（選填，留空預設：{AI_PROVIDER_PRESETS[inputAiProvider].defaultModel}）
            </label>
            <input
              type="text"
              value={inputAiModel}
              onChange={(e) => setInputAiModel(e.target.value)}
              placeholder={AI_PROVIDER_PRESETS[inputAiProvider].defaultModel}
              className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        )}

        <div className="relative mb-3">
          <input
            type={showGeminiKey ? "text" : "password"}
            value={inputGeminiKey}
            onChange={(e) => setInputGeminiKey(e.target.value)}
            placeholder={AI_PROVIDER_PRESETS[inputAiProvider].keyPlaceholder}
            className="w-full bg-background border border-border rounded-xl pl-4 pr-11 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 font-mono shadow-sm"
          />
          <button
            type="button"
            onClick={() => setShowGeminiKey(!showGeminiKey)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
          >
            {showGeminiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {geminiTestMsg && (
          <div className={`p-2.5 rounded-xl mb-3 text-xs font-medium ${geminiTestMsg.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
              : 'bg-destructive/10 text-destructive border border-destructive/20'
            }`}>
            {geminiTestMsg.text}
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={handleSaveGeminiKey}
            className="flex-1 py-2.5 px-4 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:opacity-90 transition-opacity shadow-sm"
          >
            儲存 AI 設定與金鑰
          </button>
          <button
            onClick={handleTestGemini}
            disabled={testingGemini}
            className="py-2.5 px-3.5 rounded-xl border border-border hover:bg-muted text-sm font-medium transition-colors flex items-center gap-1.5 disabled:opacity-50"
          >
            {testingGemini ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-indigo-500" />}
            {testingGemini ? "測試中..." : "測試連線"}
          </button>
          <a
            href={AI_PROVIDER_PRESETS[inputAiProvider].docsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2.5 rounded-xl border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title={`前往 ${AI_PROVIDER_PRESETS[inputAiProvider].label} 申請金鑰`}
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>

        {/* 教學連結 */}
        <div className="mt-3 p-3 bg-indigo-500/5 border border-indigo-500/20 rounded-xl flex flex-wrap gap-x-4 gap-y-1.5">
          <span className="text-xs text-muted-foreground w-full font-medium mb-0.5">📖 取得金鑰教學</span>
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-medium"
          >
            <ExternalLink className="w-3 h-3" />
            Google AI Studio（免費申請）
          </a>
          <a
            href="https://ai.google.dev/gemini-api/docs/api-key"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-medium"
          >
            <ExternalLink className="w-3 h-3" />
            官方說明文件
          </a>
          <a
            href="https://www.youtube.com/results?search_query=Gemini+API+key+%E6%95%99%E5%AD%B8"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-medium"
          >
            <ExternalLink className="w-3 h-3" />
            YouTube 影片教學
          </a>
        </div>
      </div>

      {/* 3. Google Maps API 金鑰設定 */}
      <div className={`bg-card border rounded-2xl p-5 shadow-sm mb-6 transition-all ${googleMapsQuotaExceeded ? "border-amber-500 ring-2 ring-amber-500/20" : "border-border"
        }`}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-emerald-500" />
            <h2 className="font-bold text-lg">Google Maps API 金鑰</h2>
          </div>
          {googleMapsQuotaExceeded && (
            <span className="text-[11px] bg-amber-500/20 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> 已達配額上限
            </span>
          )}
        </div>
        <div className="mb-3 p-3 bg-muted/40 border border-border/60 rounded-xl text-xs text-muted-foreground space-y-1 leading-relaxed">
          <p><strong className="text-foreground">💡 這個 API 是做什麼的？</strong></p>
          <p>• 用來顯示「附近」頁面的互動地圖，以及透過 GPS 抓出您周遭 500 公尺內的真實店家。</p>
          <p>• <strong className="text-foreground">一般可留空</strong>（會自動使用網站預設金鑰）；只有當網站共用額度用完、或您想用自己的額度時才需要填。</p>
          <p>• 若自行申請，請記得在 Google Cloud Console 同時開啟 <strong>Maps JavaScript API</strong> 與 <strong>Places API (New)</strong>。</p>
        </div>

        {googleMapsQuotaExceeded && (
          <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl mb-3 text-xs text-amber-700 dark:text-amber-300 font-medium">
            ⚠️ 提醒：您目前的 Google Maps API 金鑰已達調用上限 (Quota Exceeded)，請在下方更換新金鑰以恢復地圖與店家功能！
          </div>
        )}

        <div className="relative mb-3">
          <input
            type={showMapsKey ? "text" : "password"}
            value={inputMapsKey}
            onChange={(e) => { setInputMapsKey(e.target.value); setMapsTestMsg(null); }}
            placeholder="AIzaSy... 或 AQ.... (Google Maps API Key)"
            className="w-full bg-background border border-border rounded-xl pl-4 pr-11 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 font-mono shadow-sm"
          />
          <button
            type="button"
            onClick={() => setShowMapsKey(!showMapsKey)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
          >
            {showMapsKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {mapsTestMsg && (
          <div className={`p-2.5 rounded-xl mb-3 text-xs font-medium ${mapsTestMsg.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
              : 'bg-destructive/10 text-destructive border border-destructive/20'
            }`}>
            {mapsTestMsg.text}
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={handleSaveMapsKey}
            className="flex-1 py-2.5 px-4 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:opacity-90 transition-opacity shadow-sm"
          >
            儲存 Google Maps 金鑰
          </button>
          <button
            onClick={handleTestMaps}
            disabled={testingMaps}
            className="py-2.5 px-3.5 rounded-xl border border-border hover:bg-muted text-sm font-medium transition-colors flex items-center gap-1.5 disabled:opacity-50"
          >
            {testingMaps ? <RefreshCw className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4 text-emerald-500" />}
            {testingMaps ? "測試中..." : "測試連線"}
          </button>
          <a
            href="https://console.cloud.google.com/google/maps-apis/credentials"
            target="_blank"
            rel="noopener noreferrer"
            className="p-2.5 rounded-xl border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="前往 Google Cloud Console 申請 Maps 金鑰"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>

        {/* 教學連結 */}
        <div className="mt-3 p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl flex flex-wrap gap-x-4 gap-y-1.5">
          <span className="text-xs text-muted-foreground w-full font-medium mb-0.5">📖 取得金鑰教學</span>
          <a
            href="https://console.cloud.google.com/google/maps-apis/credentials"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-medium"
          >
            <ExternalLink className="w-3 h-3" />
            Google Cloud Console（建立金鑰）
          </a>
          <a
            href="https://developers.google.com/maps/get-started"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-medium"
          >
            <ExternalLink className="w-3 h-3" />
            Maps API 入門說明
          </a>
          <a
            href="https://www.youtube.com/results?search_query=Google+Maps+API+key+%E6%95%99%E5%AD%B8"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-medium"
          >
            <ExternalLink className="w-3 h-3" />
            YouTube 影片教學
          </a>
        </div>
      </div>

      {/* 4. 錢包概覽與快速跳轉 */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-lg">錢包卡片概況</h2>
          </div>
          <Link
            href="/dashboard"
            className="text-xs text-primary font-bold hover:underline"
          >
            管理我的錢包 →
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-2">
          <div className="p-3 bg-muted/40 rounded-xl border border-border">
            <span className="text-xs text-muted-foreground">已綁定信用卡</span>
            <div className="text-2xl font-bold mt-1 text-foreground">
              {ownedCardIds.length} <span className="text-xs font-normal text-muted-foreground">張</span>
            </div>
          </div>
          <div className="p-3 bg-muted/40 rounded-xl border border-border">
            <span className="text-xs text-muted-foreground">已啟用行動支付</span>
            <div className="text-2xl font-bold mt-1 text-foreground">
              {ownedPaymentMethods.length} <span className="text-xs font-normal text-muted-foreground">種</span>
            </div>
          </div>
        </div>
      </div>

      {/* 隱私與安全說明 */}
      <div className="flex items-start gap-2.5 p-4 rounded-xl bg-muted/20 border border-dashed border-border text-xs text-muted-foreground mb-6">
        <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          您的 API 金鑰與國籍偏好設定均儲存於本機 LocalStorage，絕不上傳至任何外部後端或伺服器，保障您的帳戶與隱私安全。
        </p>
      </div>

      {/* 5. 軟體資訊、聯絡合作與法規警語 */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm text-xs text-muted-foreground space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-bold text-foreground text-sm">PaySmart 智慧刷卡決策</span>
          <span className="px-2 py-0.5 rounded-full bg-muted text-foreground font-mono text-[11px]">v0.1.0</span>
        </div>
        <p>
          聯絡與商務合作：{" "}
          <a
            href="mailto:zuzusun.jp@gmail.com"
            className="text-primary font-medium hover:underline"
          >
            zuzusun.jp@gmail.com
          </a>
        </p>
        <div className="pt-2 border-t border-border/60 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300 font-medium">
          ⚠️ 謹慎理財 信用至上。網站內已依法規配置「謹慎理財 信用至上」警語，且不提供任何私下退佣返利。
        </div>
      </div>
    </div>
  );
}

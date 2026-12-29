'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useCardStore } from '@/store/useCardStore';
import {
  ArrowLeft,
  Cloud,
  KeyRound,
  LogIn,
  Mail,
  UserPlus,
  AlertTriangle,
  CheckCircle2,
  Smartphone,
} from 'lucide-react';

interface AuthScreenProps {
  initialMode?: 'login' | 'register';
}

export function AuthScreen({ initialMode = 'login' }: AuthScreenProps) {
  const router = useRouter();
  const supabaseReady = isSupabaseConfigured();
  const authUser = useCardStore((s) => s.authUser);

  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlMode = params.get('mode');
    if (urlMode === 'reset') {
      setMode('reset');
    } else if (urlMode === 'forgot') {
      setMode('forgot');
    }

    const supabase = createClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setMode('reset');
        setErrorMsg(null);
        setInfoMsg('請輸入您的新密碼以完成重設。');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const supabase = createClient();
    if (!supabase) {
      setErrorMsg('尚未設定 Supabase 連線環境變數，目前僅可使用本機模式。');
      return;
    }

    if (mode === 'forgot') {
      const trimmedEmail = email.trim();
      if (!trimmedEmail) {
        setErrorMsg('請輸入您的 Email 信箱');
        return;
      }
      setLoading(true);
      try {
        const redirectTo = `${window.location.origin}/login?mode=reset`;
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo,
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setInfoMsg('重設密碼信已寄出！請前往您的信箱點擊連結，即可設定新密碼。');
      } catch {
        setErrorMsg('連線失敗，請稍後再試');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'reset') {
      if (password.length < 6) {
        setErrorMsg('新密碼長度至少需 6 個字元');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('兩次輸入的密碼不一致');
        return;
      }
      setLoading(true);
      try {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setInfoMsg('密碼已更新成功！即將前往個人設定...');
        setTimeout(() => {
          router.push('/profile');
          router.refresh();
        }, 1200);
      } catch {
        setErrorMsg('連線失敗，請稍後再試');
      } finally {
        setLoading(false);
      }
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg('請輸入 Email 與密碼');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('密碼長度至少需 6 個字元');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setErrorMsg(
            error.message.includes('Invalid login credentials')
              ? 'Email 或密碼錯誤，請再試一次'
              : error.message
          );
          return;
        }
        router.push('/profile');
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        if (data.session) {
          router.push('/profile');
          router.refresh();
        } else {
          setInfoMsg('註冊成功！請前往您的信箱點擊驗證連結，驗證完成後即可登入並同步設定。');
        }
      }
    } catch {
      setErrorMsg('連線失敗，請稍後再試');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen px-4 pt-8 pb-24 bg-background max-w-md mx-auto">
      <div className="flex items-center mb-6">
        <Link href="/profile" className="p-2 -ml-2 text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <h1 className="text-2xl font-bold ml-2">帳號登入與跨平台同步</h1>
      </div>

      {/* 選用登入說明 */}
      <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 mb-6">
        <div className="flex items-start gap-3">
          <Cloud className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
          <div className="text-xs text-muted-foreground leading-relaxed space-y-1">
            <p className="font-bold text-foreground text-sm">可自由選擇是否登入系統</p>
            <p>
              不登入也能完整使用所有功能（設定儲存在本機瀏覽器）；若登入帳號，您的信用卡、行動支付與搜尋偏好都會自動同步，在手機、平板或電腦上皆可使用相同設定（個人 API 金鑰基於安全僅保留於各裝置本機，換裝置時需自行重新設定）。
            </p>
          </div>
        </div>
      </div>

      {authUser && (
        <div className="mb-6 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            <div>
              <p className="font-bold text-foreground">已登入帳號</p>
              <p className="text-xs text-muted-foreground">{authUser.email}</p>
            </div>
          </div>
          <Link
            href="/profile"
            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90"
          >
            前往設定
          </Link>
        </div>
      )}

      {!supabaseReady && (
        <div className="mb-6 p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed space-y-1">
              <p className="font-bold text-sm">尚未設定雲端資料庫連線</p>
              <p>
                請在專案 <code className="px-1 py-0.5 rounded bg-background/70">.env.local</code> 設定{' '}
                <code className="px-1 py-0.5 rounded bg-background/70">NEXT_PUBLIC_SUPABASE_URL</code> 與{' '}
                <code className="px-1 py-0.5 rounded bg-background/70">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>，並執行{' '}
                <code className="px-1 py-0.5 rounded bg-background/70">supabase/schema.sql</code> 以啟用跨裝置帳號同步。
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
        {(mode === 'login' || mode === 'register') && (
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-muted rounded-xl mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-1.5 transition-all ${mode === 'login'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
                }`}
            >
              <LogIn className="w-4 h-4" />
              登入
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-1.5 transition-all ${mode === 'register'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
                }`}
            >
              <UserPlus className="w-4 h-4" />
              註冊新帳號
            </button>
          </div>
        )}

        {mode === 'forgot' && (
          <div className="mb-5">
            <h2 className="text-base font-bold text-foreground">忘記密碼</h2>
            <p className="text-xs text-muted-foreground mt-1">
              請輸入您註冊時使用的 Email，我們將寄送重設密碼連結給您。
            </p>
          </div>
        )}

        {mode === 'reset' && (
          <div className="mb-5">
            <h2 className="text-base font-bold text-foreground">設定新密碼</h2>
            <p className="text-xs text-muted-foreground mt-1">
              請輸入您的新密碼（至少 6 個字元）以完成重設。
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">Email 信箱</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-foreground">
                  {mode === 'reset' ? '新密碼（至少 6 碼）' : '密碼（至少 6 碼）'}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    忘記密碼？
                  </button>
                )}
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'reset' ? '請輸入新密碼' : '請輸入密碼'}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">確認新密碼</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="請再次輸入新密碼"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !supabaseReady}
            className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {loading
              ? '處理中...'
              : mode === 'login'
                ? '登入並同步設定'
                : mode === 'register'
                  ? '建立帳號並啟用同步'
                  : mode === 'forgot'
                    ? '寄送重設密碼信'
                    : '更新密碼'}
          </button>

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="w-full py-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              返回登入
            </button>
          )}
        </form>
      </div>

      {/* 不登入繼續使用 */}
      <Link
        href="/"
        className="mt-4 w-full py-3 rounded-xl border border-border bg-card hover:bg-muted/50 text-sm font-medium text-foreground flex items-center justify-center gap-2 transition-colors"
      >
        <Smartphone className="w-4 h-4 text-muted-foreground" />
        先不登入，繼續使用本機模式
      </Link>
    </div>
  );
}

export default function LoginPage() {
  return <AuthScreen initialMode="login" />;
}


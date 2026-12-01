/**
 * 簡易記憶體內（In-memory）IP 速率限制器 (Rate Limiter)
 * 防止 Google Places 與 Gemini API 遭到單一 IP 惡意短時間爆刷
 */

interface RateLimitRecord {
  count: number;
  resetTime: number; // 到期時間戳記 (毫秒)
}

// 記憶體中儲存 IP 請求狀態的 Map
const ipStore = new Map<string, RateLimitRecord>();

// 定期每 60 秒清理已過期紀錄，防止記憶體洩漏
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    for (const [ip, record] of ipStore.entries()) {
      if (now > record.resetTime) {
        ipStore.delete(ip);
      }
    }
  }, 60 * 1000);
}

export interface RateLimitOptions {
  limit?: number;     // 窗口期內最大請求次數，預設 15 次
  windowMs?: number;  // 窗口時間長度（毫秒），預設 60,000 毫秒（1 分鐘）
}

export interface RateLimitResult {
  allowed: boolean;   // 是否允許通過
  remaining: number; // 剩餘可用次數
  resetInSec: number;// 距離重設剩餘秒數
  ip: string;        // 客戶端 IP
}

export function checkRateLimit(
  request: Request,
  options: RateLimitOptions = {}
): RateLimitResult {
  const limit = options.limit ?? 15;
  const windowMs = options.windowMs ?? 60 * 1000;

  // 提取客戶端 IP 位址（支援各類反向代理與 Vercel / Cloudflare 標頭）
  const forwardedFor = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const cfConnectingIp = request.headers.get('cf-connecting-ip');
  
  const ip =
    cfConnectingIp ||
    realIp ||
    (forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1');

  const now = Date.now();
  const existing = ipStore.get(ip);

  // 1. 若該 IP 無紀錄或已超過重設時間，重置窗口
  if (!existing || now > existing.resetTime) {
    ipStore.set(ip, {
      count: 1,
      resetTime: now + windowMs,
    });
    return {
      allowed: true,
      remaining: limit - 1,
      resetInSec: Math.ceil(windowMs / 1000),
      ip,
    };
  }

  // 2. 若次數已達上限，阻擋並回傳拒絕
  if (existing.count >= limit) {
    const resetInSec = Math.max(1, Math.ceil((existing.resetTime - now) / 1000));
    return {
      allowed: false,
      remaining: 0,
      resetInSec,
      ip,
    };
  }

  // 3. 次數增加並放行
  existing.count += 1;
  const resetInSec = Math.max(1, Math.ceil((existing.resetTime - now) / 1000));
  return {
    allowed: true,
    remaining: limit - existing.count,
    resetInSec,
    ip,
  };
}


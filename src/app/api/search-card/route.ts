import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { checkRateLimit } from '@/lib/rateLimit';

const GEMINI_MODEL_CANDIDATES = Array.from(
  new Set(
    [
      process.env.GEMINI_MODEL,
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-2.5-flash',
      'gemini-2.0-flash',
    ].filter((m): m is string => Boolean(m))
  )
);

/** 只有 ya29. 是真正的 OAuth2 Access Token，AQ. 是新版 API Key 格式 */
function isOAuthToken(key: string) {
  return key.startsWith('ya29.');
}

async function callGeminiWithOAuth(token: string, modelName: string, prompt: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`[${res.status} ${res.statusText}] ${err?.error?.message || JSON.stringify(err)}`);
  }

  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

async function callGeminiWithApiKey(apiKey: string, modelName: string, prompt: string): Promise<string> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: modelName,
    generationConfig: { responseMimeType: 'application/json' },
  });
  const result = await model.generateContent(prompt);
  return result.response.text();
}

function isModelUnavailableError(errText: string): boolean {
  const lower = errText.toLowerCase();
  return (
    errText.includes('404') ||
    lower.includes('not found') ||
    lower.includes('no longer available') ||
    lower.includes('is not supported')
  );
}

async function callGeminiWithFallback(apiKey: string, prompt: string): Promise<string> {
  let lastError: unknown;
  for (const modelName of GEMINI_MODEL_CANDIDATES) {
    try {
      return isOAuthToken(apiKey)
        ? await callGeminiWithOAuth(apiKey, modelName, prompt)
        : await callGeminiWithApiKey(apiKey, modelName, prompt);
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (!isModelUnavailableError(msg)) {
        throw err;
      }
    }
  }
  throw lastError;
}

export async function POST(request: Request) {
  // IP 速率限制保護（每分鐘單一 IP 最多 15 次）
  const rateLimit = checkRateLimit(request, { limit: 15, windowMs: 60 * 1000 });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `AI 搜尋請求過於頻繁（每分鐘上限 15 次），請等待 ${rateLimit.resetInSec} 秒後再試。`,
        isRateLimited: true,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(rateLimit.resetInSec),
        },
      }
    );
  }

  const { query, bank, apiKey: clientApiKey, searchDate } = await request.json();

  if (!query) {
    return NextResponse.json({ error: 'Missing query' }, { status: 400 });
  }

  const now = new Date();
  const dateLabel = searchDate || `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`;

  const apiKey = clientApiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: '請先在「我的」頁面填寫 Gemini API Key，才能啟用 AI 搜尋功能！' },
      { status: 401 }
    );
  }

  const prompt = `
    你是一個台灣信用卡專家。請以「${dateLabel}」為基準日期，根據使用者提供的銀行名稱與卡片關鍵字，提取該信用卡截至目前最新的回饋資訊。
    
    查詢日期：${dateLabel}
    卡片銀行：${bank}
    關鍵字：${query}
    
    請回傳以下 JSON 格式：
    {
      "name": "完整的卡片名稱",
      "bank": "銀行名稱",
      "imageUrl": "https://images.unsplash.com/photo-1563013544-824eae8a5946?w=400&q=80",
      "baseRate": 1.0,
      "overseasBaseRate": 1.0,
      "plans": [],
      "rewards": [
        {
          "storeId": "all",
          "paymentMethod": "all",
          "extraRate": 2.0,
          "description": "回饋說明",
          "isLoginRequired": false
        }
      ]
    }
    `;

  try {
    const responseText = await callGeminiWithFallback(apiKey, prompt);

    const cardData = JSON.parse(responseText);
    return NextResponse.json(cardData);
  } catch (error: unknown) {
    console.error('Gemini API Error:', error);
    const errText = error instanceof Error ? error.message : String(error);
    const isQuota =
      errText.includes('429') ||
      errText.includes('RESOURCE_EXHAUSTED') ||
      errText.toLowerCase().includes('quota') ||
      errText.toLowerCase().includes('rate limit');

    if (isQuota) {
      return NextResponse.json(
        {
          error: '⚠️ Gemini API 金鑰已達調用上限 (Quota Exceeded)！請前往「我的」設定更新金鑰。',
          isQuotaExceeded: true,
          quotaType: 'gemini',
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : '無法搜尋卡片資訊，請稍後再試。' },
      { status: 500 }
    );
  }
}

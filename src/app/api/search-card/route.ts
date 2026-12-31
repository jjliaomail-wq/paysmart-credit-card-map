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

function extractJsonFromText(text: string): string {
  const cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  return match ? match[0] : cleaned;
}

async function callGeminiWithOAuth(
  token: string,
  modelName: string,
  prompt: string,
  useSearchGrounding = false
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;
  const body = useSearchGrounding
    ? {
        contents: [{ parts: [{ text: prompt }] }],
        tools: [{ googleSearch: {} }],
      }
    : {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`[${res.status} ${res.statusText}] ${err?.error?.message || JSON.stringify(err)}`);
  }

  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

async function callGeminiWithApiKey(
  apiKey: string,
  modelName: string,
  prompt: string,
  useSearchGrounding = false
): Promise<string> {
  const genAI = new GoogleGenerativeAI(apiKey);
  if (useSearchGrounding) {
    const model = genAI.getGenerativeModel({
      model: modelName,
      tools: [{ googleSearch: {} } as never],
    });
    const result = await model.generateContent(prompt);
    return result.response.text();
  }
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
    errText.includes('503') ||
    errText.includes('500') ||
    lower.includes('not found') ||
    lower.includes('no longer available') ||
    lower.includes('is not supported') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('unavailable')
  );
}

async function discoverAvailableModels(apiKey: string): Promise<string[]> {
  try {
    const isOAuth = isOAuthToken(apiKey);
    const url = isOAuth
      ? 'https://generativelanguage.googleapis.com/v1beta/models'
      : `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      headers: isOAuth ? { Authorization: `Bearer ${apiKey}` } : undefined,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    const supported = (data.models || [])
      .filter(
        (m) =>
          m.name &&
          m.supportedGenerationMethods?.includes('generateContent') &&
          m.name.includes('gemini') &&
          !m.name.includes('embedding') &&
          !m.name.includes('aqa') &&
          !m.name.includes('vision')
      )
      .map((m) => m.name!.replace(/^models\//, ''));

    // 優先使用 flash-lite / flash，速度最快且免費額度最高
    supported.sort((a, b) => {
      const score = (n: string) =>
        n.includes('flash-lite') ? 0 : n.includes('flash') ? 1 : n.includes('pro') ? 2 : 3;
      return score(a) - score(b);
    });
    return supported;
  } catch {
    return [];
  }
}

function formatFriendlyGeminiError(errText: string): string {
  const lower = errText.toLowerCase();
  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    (errText.includes('400') && lower.includes('key'))
  ) {
    return '這組 Gemini API 金鑰格式或內容不正確，請確認有完整複製「AIzaSy...」開頭的金鑰，前後不要多出空白。';
  }
  if (errText.includes('403') || lower.includes('permission_denied') || lower.includes('not enabled')) {
    return '這組金鑰沒有使用 Gemini API 的權限（可能設了網域限制，或專案沒開通 Generative Language API）。建議到 Google AI Studio 直接重新產生一把新金鑰。';
  }
  if (
    errText.includes('503') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('unavailable')
  ) {
    return '✅ 你的金鑰是有效的！只是 Google AI 伺服器目前暫時塞車（503 高負載），請等 10～30 秒後再按一次測試或搜尋。';
  }
  if (
    errText.includes('404') ||
    lower.includes('no longer available') ||
    lower.includes('not found') ||
    lower.includes('is not supported')
  ) {
    return '目前這組金鑰找不到可用的 Gemini 模型（可能 Google 已停用舊模型或此金鑰未開通新模型）。請到 Google AI Studio 重新建立一組新的 API Key 再試一次。';
  }
  return `AI 連線失敗：${errText}`;
}

async function callGeminiWithFallback(apiKey: string, prompt: string): Promise<string> {
  const discovered = await discoverAvailableModels(apiKey);
  const candidates = Array.from(new Set([...discovered, ...GEMINI_MODEL_CANDIDATES]));
  let lastError: unknown;
  for (const modelName of candidates) {
    // 優先嘗試開啟 Google 搜尋聯網查詢官網；若該模型不支援 tool 再降級為純 JSON 模式
    for (const useSearch of [true, false]) {
      try {
        return isOAuthToken(apiKey)
          ? await callGeminiWithOAuth(apiKey, modelName, prompt, useSearch)
          : await callGeminiWithApiKey(apiKey, modelName, prompt, useSearch);
      } catch (err: unknown) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (useSearch && (msg.includes('400') || msg.toLowerCase().includes('tool') || msg.toLowerCase().includes('search'))) {
          continue;
        }
        if (!isModelUnavailableError(msg)) {
          throw err;
        }
        break;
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

  const { query, bank, apiKey: clientApiKey, searchDate, mode } = await request.json();

  if (!query && mode !== 'list_bank_cards') {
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

  if (mode === 'list_bank_cards' && bank) {
    const listPrompt = `
      你是一個台灣信用卡專家。請以「${dateLabel}」為基準日期，使用 Google 搜尋查詢「${bank}」官方網站上的信用卡總覽，盡可能列出該銀行目前發行中及經典仍可續用之舊卡（最多 15 張）。
      
      請僅回傳一個純 JSON 物件（不要多餘解釋文字），格式如下：
      {
        "bank": "${bank}",
        "officialUrl": "該銀行信用卡總覽官方網址",
        "cards": [
          {
            "name": "完整卡片名稱",
            "baseRate": 1.0,
            "overseasBaseRate": 1.5,
            "highlight": "一句話回饋重點"
          }
        ]
      }
    `;

    try {
      const responseText = await callGeminiWithFallback(apiKey, listPrompt);
      const listData = JSON.parse(extractJsonFromText(responseText));
      return NextResponse.json(listData);
    } catch (error: unknown) {
      const errText = error instanceof Error ? error.message : String(error);
      const isQuota =
        errText.includes('429') ||
        errText.includes('RESOURCE_EXHAUSTED') ||
        errText.toLowerCase().includes('quota');
      if (isQuota) {
        return NextResponse.json(
          { error: '⚠️ Gemini API 金鑰已達調用上限！請前往「我的」更新金鑰。', isQuotaExceeded: true },
          { status: 429 }
        );
      }
      return NextResponse.json({ error: formatFriendlyGeminiError(errText) }, { status: 500 });
    }
  }

  const prompt = `
    你是一個台灣信用卡專家。請以「${dateLabel}」為基準日期，優先使用 Google 搜尋查詢該發卡銀行官方網站（官網）最新公告，提取使用者指定的信用卡回饋資訊。
    注意：若使用者查詢的是舊卡、經典卡或已停發但仍可續用的信用卡，也請務必如實查詢該舊卡的最新續用／現行回饋規則，不要自動替換成其他新卡。
    
    查詢日期：${dateLabel}
    卡片銀行：${bank}
    關鍵字：${query}
    
    請僅回傳一個純 JSON 物件（不要多餘解釋文字），格式如下：
    {
      "name": "完整的卡片名稱",
      "bank": "銀行名稱",
      "officialUrl": "該發卡銀行官網介紹頁完整網址（若無則留空字串）",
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

    const cardData = JSON.parse(extractJsonFromText(responseText));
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
      { error: formatFriendlyGeminiError(errText) },
      { status: 500 }
    );
  }
}

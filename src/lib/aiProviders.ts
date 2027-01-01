export type AiProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'openrouter'
  | 'custom';

export interface AiProviderPreset {
  id: AiProviderId;
  label: string;
  defaultModel: string;
  defaultBaseUrl: string;
  keyPlaceholder: string;
  docsUrl: string;
  hint: string;
}

export const AI_PROVIDER_PRESETS: Record<AiProviderId, AiProviderPreset> = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    defaultBaseUrl: '',
    keyPlaceholder: 'AIzaSy...',
    docsUrl: 'https://aistudio.google.com/app/apikey',
    hint: '提供免費額度且支援聯網搜尋官網最新權益',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI (ChatGPT)',
    defaultModel: 'gpt-4o-mini',
    defaultBaseUrl: 'https://api.openai.com/v1',
    keyPlaceholder: 'sk-proj-...',
    docsUrl: 'https://platform.openai.com/api-keys',
    hint: '支援 GPT-4o / GPT-4.1 系列模型',
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic Claude',
    defaultModel: 'claude-3-5-haiku-latest',
    defaultBaseUrl: 'https://api.anthropic.com',
    keyPlaceholder: 'sk-ant-...',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    hint: '支援 Claude 3.5 / Sonnet / Haiku 系列',
  },
  groq: {
    id: 'groq',
    label: 'Groq (高速免費額度)',
    defaultModel: 'llama-3.3-70b-versatile',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    keyPlaceholder: 'gsk_...',
    docsUrl: 'https://console.groq.com/keys',
    hint: '提供免費高速推論額度（Llama 3.3 等）',
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter (多模型聚合)',
    defaultModel: 'google/gemini-2.0-flash-001',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    keyPlaceholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
    hint: '單一金鑰可切換多家免費與付費模型',
  },
  custom: {
    id: 'custom',
    label: '自訂 (OpenAI 相容 API)',
    defaultModel: 'deepseek-chat',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    keyPlaceholder: 'sk-...',
    docsUrl: 'https://platform.deepseek.com/',
    hint: '支援 DeepSeek、Ollama、vLLM 等 OpenAI 相容端點',
  },
};

export const AI_PROVIDER_LIST: AiProviderPreset[] = Object.values(AI_PROVIDER_PRESETS);


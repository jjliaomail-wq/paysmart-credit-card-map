import { PaymentMethod } from '@/data/mockData';

export interface PaymentAppLinkInfo {
  label: string;
  url: string; // iOS / 通用 URL Scheme 或 Universal Link
  scheme?: string;
  androidPackage?: string;
  fallbackUrl?: string;
  hint?: string;
}

const PAYMENT_APP_LINKS: Record<string, PaymentAppLinkInfo> = {
  linepay: {
    label: '開啟 LINE Pay',
    url: 'https://line.me/R/pay',
    androidPackage: 'com.linecorp.linepay',
    fallbackUrl: 'https://pay.line.me/portal/tw/main',
  },
  pxpayplus: {
    label: '開啟全支付',
    url: 'com.pxpayplus.plus://',
    scheme: 'com.pxpayplus.plus',
    androidPackage: 'com.pxpayplus.app',
    fallbackUrl: 'https://apps.apple.com/tw/app/id1612745778',
  },
  jkopay: {
    label: '開啟街口支付',
    url: 'jkos://showQRCode',
    scheme: 'jkos',
    androidPackage: 'com.jkos.app',
    fallbackUrl: 'https://www.jkopay.com/',
  },
  easywallet: {
    label: '開啟悠遊付',
    url: 'easywallet://',
    scheme: 'easywallet',
    androidPackage: 'com.easycard.wallet',
    fallbackUrl: 'https://easywallet.easycard.com.tw/',
  },
  icashpay: {
    label: '開啟 icash Pay',
    url: 'icashpay://www.icashpay.com.tw/ICP?Action=Mainaction&Event=PayQrCode',
    scheme: 'icashpay',
    androidPackage: 'com.icash.icashpay',
    fallbackUrl: 'https://www.icashpay.com.tw/',
  },
  taiwanpay: {
    label: '開啟台灣Pay',
    url: 'twmpshortcut://',
    scheme: 'twmpshortcut',
    androidPackage: 'tw.com.twmp.twhcewallet',
    fallbackUrl: 'https://www.taiwanpay.com.tw/',
  },
  taishinpay: {
    label: '開啟 Richart Life',
    url: 'https://www.taishinbank.com.tw/TSB/personal/digital/RichartLife/',
    androidPackage: 'tw.com.taishinbank.ccapp',
    fallbackUrl: 'https://www.taishinbank.com.tw/TSB/personal/digital/RichartLife/',
  },
  pluspay: {
    label: '開啟全盈+PAY',
    url: 'https://www.pluspay.com.tw/',
    androidPackage: 'grasea.familife',
    fallbackUrl: 'https://www.pluspay.com.tw/',
  },
  pipay: {
    label: '開啟 Pi 拍錢包',
    url: 'pi://widget/QRCode',
    scheme: 'pi',
    androidPackage: 'tw.com.pchome.android.pi',
    fallbackUrl: 'https://www.piapp.com.tw/',
  },
  gamapay: {
    label: '開啟橘子支付',
    url: 'gashpay://',
    scheme: 'gashpay',
    androidPackage: 'com.gashpay.personal',
    fallbackUrl: 'https://www.gamapay.com.tw/',
  },
  googlepay: {
    label: '開啟 Google 錢包',
    url: 'https://wallet.google.com/',
    androidPackage: 'com.google.android.apps.walletnfcrel',
    fallbackUrl: 'https://wallet.google.com/',
  },
  applepay: {
    label: 'Apple 錢包',
    url: 'shoebox://',
    fallbackUrl: 'https://support.apple.com/zh-tw/HT201239',
    hint: 'iPhone 連按兩下側邊鍵也可直接喚起 Apple Pay',
  },
  samsungpay: {
    label: '開啟 Samsung Wallet',
    url: 'samsungpay://',
    scheme: 'samsungpay',
    androidPackage: 'com.samsung.android.spay',
    fallbackUrl: 'https://www.samsung.com/tw/apps/samsung-wallet/',
  },
};

export function getPaymentAppLink(method: PaymentMethod): PaymentAppLinkInfo | null {
  return PAYMENT_APP_LINKS[method] || null;
}

/** 依裝置系統產生最佳開啟連結（Android 使用 intent:// 精準指定套件名稱；iOS 使用真實 URL Scheme / Universal Link） */
export function resolvePaymentLaunchUrl(info: PaymentAppLinkInfo): string {
  if (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent) && info.androidPackage) {
    const schemePart = info.scheme ? `scheme=${info.scheme};` : '';
    const fallback = info.fallbackUrl
      ? `S.browser_fallback_url=${encodeURIComponent(info.fallbackUrl)};`
      : '';
    return `intent://pay#Intent;${schemePart}package=${info.androidPackage};${fallback}end`;
  }
  return info.url;
}

export function launchPaymentApp(info: PaymentAppLinkInfo): void {
  if (typeof window === 'undefined') return;
  const targetUrl = resolvePaymentLaunchUrl(info);
  window.location.href = targetUrl;
}

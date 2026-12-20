import { PaymentMethod } from '@/data/mockData';

export interface PaymentAppLinkInfo {
  label: string;
  /** iOS / 通用連結（Universal Link 或 iOS URL Scheme） */
  url: string;
  /** Android Chrome intent:// 使用的 scheme（不帶 host，確保相容僅宣告 scheme 的 App） */
  androidScheme?: string;
  /** Android Google Play 套件名稱 */
  androidPackage?: string;
  hint?: string;
}

const PAYMENT_APP_LINKS: Record<string, PaymentAppLinkInfo> = {
  linepay: {
    label: '開啟 LINE Pay',
    url: 'https://line.me/R/pay',
    androidPackage: 'com.linecorp.linepay',
  },
  pxpayplus: {
    label: '開啟全支付',
    url: 'com.pxpayplus.plus://',
    androidScheme: 'pxpayplus',
    androidPackage: 'com.pxpayplus.app',
  },
  jkopay: {
    label: '開啟街口支付',
    url: 'jkos://showQRCode',
    androidScheme: 'jkos',
    androidPackage: 'com.jkos.app',
  },
  easywallet: {
    label: '開啟悠遊付',
    url: 'easywallet://',
    androidScheme: 'easywallet',
    androidPackage: 'com.easycard.wallet',
  },
  icashpay: {
    label: '開啟 icash Pay',
    url: 'icashpay://www.icashpay.com.tw/ICP?Action=Mainaction&Event=PayQrCode',
    androidScheme: 'icashpay',
    androidPackage: 'com.icash.icashpay',
  },
  taiwanpay: {
    label: '開啟台灣Pay',
    url: 'twmpshortcut://',
    androidScheme: 'twmpshortcut',
    androidPackage: 'tw.com.twmp.twhcewallet',
  },
  taishinpay: {
    label: '開啟 Richart Life',
    url: 'https://www.taishinbank.com.tw/TSB/personal/digital/RichartLife/',
    androidPackage: 'tw.com.taishinbank.ccapp',
  },
  pluspay: {
    label: '開啟全盈+PAY',
    url: 'https://www.pluspay.com.tw/',
    androidPackage: 'grasea.familife',
  },
  pipay: {
    label: '開啟 Pi 拍錢包',
    url: 'pi://widget/QRCode',
    androidScheme: 'pi',
    androidPackage: 'tw.com.pchome.android.pi',
  },
  gamapay: {
    label: '開啟橘子支付',
    url: 'gashpay://',
    androidScheme: 'gashpay',
    androidPackage: 'com.gashpay.personal',
  },
  googlepay: {
    label: '開啟 Google 錢包',
    url: 'https://wallet.google.com/',
    androidPackage: 'com.google.android.apps.walletnfcrel',
  },
  applepay: {
    label: 'Apple 錢包',
    url: 'shoebox://',
    hint: 'iPhone 連按兩下側邊鍵也可直接喚起 Apple Pay',
  },
  samsungpay: {
    label: '開啟 Samsung Wallet',
    url: 'samsungpay://',
    androidScheme: 'samsungpay',
    androidPackage: 'com.samsung.android.spay',
  },
};

export function getPaymentAppLink(method: PaymentMethod): PaymentAppLinkInfo | null {
  return PAYMENT_APP_LINKS[method] || null;
}

/** 依裝置系統產生最佳開啟連結（Android 使用正確 intent://#Intent;scheme=...;package=...; 並以 Google Play 為備援） */
export function resolvePaymentLaunchUrl(info: PaymentAppLinkInfo): string {
  if (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)) {
    // 若有明確的 androidScheme + androidPackage，使用標準 Chrome intent://（不帶 host）並將備援導向 Google Play
    if (info.androidScheme && info.androidPackage) {
      const playStoreUrl = `https://play.google.com/store/apps/details?id=${info.androidPackage}`;
      return `intent://#Intent;scheme=${info.androidScheme};package=${info.androidPackage};S.browser_fallback_url=${encodeURIComponent(playStoreUrl)};end`;
    }
    // 沒有 custom scheme 的項目（如 LINE Pay、Google 錢包、Richart Life），直接開 https:// Universal/App Link
    if (info.url.startsWith('https://')) {
      return info.url;
    }
    if (info.androidPackage) {
      return `https://play.google.com/store/apps/details?id=${info.androidPackage}`;
    }
  }
  return info.url;
}

export function launchPaymentApp(info: PaymentAppLinkInfo): void {
  if (typeof window === 'undefined') return;
  const targetUrl = resolvePaymentLaunchUrl(info);
  window.location.href = targetUrl;
}

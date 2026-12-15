import { PaymentMethod } from '@/data/mockData';

export interface PaymentAppLinkInfo {
  label: string;
  url: string;
  hint?: string;
}

const PAYMENT_APP_LINKS: Record<string, PaymentAppLinkInfo> = {
  linepay: { label: '開啟 LINE Pay', url: 'https://line.me/R/pay' },
  jkopay: { label: '開啟街口支付', url: 'jkopay://' },
  pxpayplus: { label: '開啟全支付', url: 'pxpayplus://' },
  easywallet: { label: '開啟悠遊付', url: 'easywallet://' },
  taiwanpay: { label: '開啟台灣Pay', url: 'taiwanpay://' },
  icashpay: { label: '開啟 icash Pay', url: 'icashpay://' },
  pipay: { label: '開啟 Pi 拍錢包', url: 'pipay://' },
  taishinpay: { label: '開啟 Richart Life', url: 'richartlife://' },
  pluspay: { label: '開啟全盈+PAY', url: 'pluspay://' },
  googlepay: { label: '開啟 Google 錢包', url: 'https://wallet.google.com/' },
  applepay: { label: 'Apple 錢包', url: 'shoebox://', hint: 'iPhone 連按兩下側邊鍵也可直接喚起 Apple Pay' },
};

export function getPaymentAppLink(method: PaymentMethod): PaymentAppLinkInfo | null {
  return PAYMENT_APP_LINKS[method] || null;
}


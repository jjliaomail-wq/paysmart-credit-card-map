"use client";

import { useState } from "react";

// 根據銀行名稱產生固定的漸層色系
const BANK_GRADIENTS: Record<string, [string, string]> = {
  "國泰世華": ["#1a56db", "#7e3af2"],
  "台新銀行": ["#e3342f", "#f98080"],
  "台北富邦": ["#ff6b35", "#f7b731"],
  "玉山銀行": ["#0cad8a", "#38a169"],
  "中國信託": ["#1c64f2", "#00b4d8"],
  "聯邦銀行": ["#7e3af2", "#e040fb"],
  "星展銀行": ["#d32f2f", "#ff5722"],
  "永豐銀行": ["#2b7a78", "#3aafa9"],
};

function getGradient(bank: string): [string, string] {
  return BANK_GRADIENTS[bank] || ["#4b5563", "#9ca3af"];
}

function getInitials(bank: string): string {
  // 去掉常見後綴，取前兩字
  return bank.replace(/銀行|信託|世華|台北|聯邦|星展|永豐/g, "").slice(0, 2);
}

interface CardAvatarProps {
  bank: string;
  name: string;
  imageUrl?: string;
  className?: string;
}

export function CardAvatar({ bank, name, imageUrl, className = "" }: CardAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const gradient = getGradient(bank);
  const initials = getInitials(bank || name);

  if (imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className={`object-cover w-full h-full ${className}`}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <div
      className={`w-full h-full flex items-center justify-center text-white font-bold select-none ${className}`}
      style={{
        background: `linear-gradient(135deg, ${gradient[0]}, ${gradient[1]})`,
      }}
    >
      <span style={{ fontSize: "0.6rem", letterSpacing: "0.02em" }}>{initials}</span>
    </div>
  );
}

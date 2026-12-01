"use client";

import { useState, use } from "react";
import { mockStores, mobilePayments, PaymentMethod } from "@/data/mockData";
import { ArrowLeft, Loader2, Search, Edit2, CheckCircle2, Save, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCardStore } from "@/store/useCardStore";
import { getLocalizedStore } from "@/utils/storeLocalization";
import { CardPlanComparison } from "@/components/features/CardPlanComparison";

export default function CardDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  // Unwrap params
  const unwrappedParams = use(params);
  const cardId = unwrappedParams.id;
  
  const { 
    ownedCardIds, 
    toggleCard, 
    customCards,
    getCardData, 
    updateCardDetails, 
    updateCardBaseRates, 
    addCardReward, 
    deleteCardReward, 
    updateCardReward, 
    updateCardPlan, 
    deleteCard, 
    userNationality 
  } = useCardStore();
  
  const isOwned = ownedCardIds.includes(cardId);
  const card = getCardData(cardId);

  // Edit state for rates
  const [editBaseRate, setEditBaseRate] = useState(card?.baseRate ?? 0);
  const [editOverseasRate, setEditOverseasRate] = useState(card?.overseasBaseRate ?? 0);
  const [editName, setEditName] = useState(card?.name ?? "");
  const [editBank, setEditBank] = useState(card?.bank ?? "");
  
  // State for adding a new reward
  const [isAddingReward, setIsAddingReward] = useState(false);
  const [newReward, setNewReward] = useState({
    storeId: 'all',
    paymentMethod: 'physical' as PaymentMethod,
    extraRate: 0,
    description: '',
    requiredPlan: undefined as string | undefined,
  });

  if (!card) {
    return <div className="p-8 text-center">找不到此卡片</div>;
  }

  const handleSaveRates = () => {
    updateCardBaseRates(cardId, editBaseRate, editOverseasRate);
    updateCardDetails(cardId, { name: editName, bank: editBank });
    setIsEditing(false);
  };
  
  const handleDeleteCard = () => {
    if (confirm("確定要刪除這張自訂卡片嗎？")) {
      deleteCard(cardId);
      router.push("/dashboard");
    }
  };

  const handleAddReward = () => {
    if (!newReward.description) return;
    addCardReward(cardId, {
      id: `custom_${Date.now()}`,
      storeId: newReward.storeId,
      paymentMethod: newReward.paymentMethod,
      extraRate: newReward.extraRate,
      description: newReward.description,
      isLoginRequired: false,
      requiredPlan: newReward.requiredPlan,
    });
    setIsAddingReward(false);
    setNewReward({ storeId: 'all', paymentMethod: 'physical', extraRate: 0, description: '', requiredPlan: undefined });
  };

  const getStoreName = (storeId: string, storeCategory?: string) => {
    if (storeId === 'all' && storeCategory) return `${storeCategory} 通路`;
    if (storeId === 'all') return '所有通路';
    if (storeId === 'overseas:ALL') return '海外 (全球)';
    if (storeId.startsWith('overseas:')) return `海外 (${storeId.split(':')[1]})`;
    const foundStore = mockStores.find(s => s.id === storeId);
    if (foundStore) {
      return getLocalizedStore(foundStore, userNationality).name;
    }
    return storeId;
  };

  const getPaymentName = (method: string) => {
    if (method === 'all') return '不限';
    return mobilePayments.find(m => m.id === method)?.name || method;
  };

  return (
    <div className="flex flex-col min-h-screen px-4 pt-8 pb-24 bg-background">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <button onClick={() => router.back()} className="p-2 -ml-2 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-xl font-bold ml-2 truncate max-w-[200px]">{card.name}</h1>
        </div>
        <button 
          onClick={() => toggleCard(card.id)}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
            isOwned ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          {isOwned ? (
            <><CheckCircle2 className="w-4 h-4" /> 已在錢包</>
          ) : (
            <><Plus className="w-4 h-4" /> 加入錢包</>
          )}
        </button>
      </div>

      <div className="flex flex-col items-center mb-8 relative">
        <div className="w-48 h-32 rounded-xl bg-muted overflow-hidden shadow-lg mb-4">
          <img src={card.imageUrl} alt={card.name} className="object-cover w-full h-full" />
        </div>
        {isEditing ? (
          <div className="space-y-2 text-center w-full max-w-xs mb-2">
            <input 
              type="text" 
              className="w-full bg-background border border-primary/30 rounded-md px-2 py-1 text-xl font-bold text-center focus:outline-none"
              value={editName} 
              onChange={e => setEditName(e.target.value)} 
            />
            <input 
              type="text" 
              className="w-full bg-background border border-border rounded-md px-2 py-1 text-sm text-center text-muted-foreground focus:outline-none"
              value={editBank} 
              onChange={e => setEditBank(e.target.value)} 
            />
          </div>
        ) : (
          <>
            <h2 className="text-2xl font-bold">{card.name}</h2>
            <p className="text-muted-foreground">{card.bank}</p>
          </>
        )}
        
        {isOwned && !isEditing && (
          <button 
            onClick={() => {
              setEditBaseRate(card.baseRate);
              setEditOverseasRate(card.overseasBaseRate || 0);
              setEditName(card.name);
              setEditBank(card.bank);
              setIsEditing(true);
            }} 
            className="absolute top-0 right-0 p-2 bg-muted rounded-full text-muted-foreground hover:text-foreground transition-colors"
            title="自訂卡片回饋"
          >
            <Edit2 className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Google Search Shortcut for Custom Cards */}
      {cardId.startsWith('custom-') && (
        <a 
          href={`https://www.google.com/search?q=${encodeURIComponent((isEditing ? editBank : card.bank) + ' ' + (isEditing ? editName : card.name) + ' 信用卡回饋')}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-3 mb-6 bg-[#4285F4]/10 text-[#4285F4] rounded-xl border border-[#4285F4]/20 font-bold hover:bg-[#4285F4]/20 transition-colors"
        >
          <Search className="w-4 h-4" />
          去 Google 搜尋此卡片回饋資訊
        </a>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 space-y-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground text-sm flex items-center gap-2">
            <Search className="w-4 h-4" /> 正在搜尋最新折扣資料...
          </p>
        </div>
      ) : (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          
          {/* Plan Selection and Comprehensive Comparison */}
          {card.plans && card.plans.length > 0 && (
            <CardPlanComparison card={card} compact={false} />
          )}

          {/* Base Rates */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 bg-primary/10 rounded-2xl border border-primary/20">
              <p className="text-xs text-primary font-medium mb-1">一般消費回饋</p>
              {isEditing ? (
                <div className="flex items-center">
                  <input 
                    type="number" step="0.1" 
                    className="w-full bg-background border border-primary/30 rounded-md px-2 py-1 text-lg font-bold text-primary focus:outline-none"
                    value={editBaseRate} 
                    onChange={e => setEditBaseRate(Number(e.target.value))} 
                  />
                  <span className="ml-1 text-primary font-bold">%</span>
                </div>
              ) : (
                <p className="text-2xl font-extrabold text-primary">{card.baseRate}%</p>
              )}
            </div>
            
            <div className="p-4 bg-blue-50 dark:bg-blue-950/30 rounded-2xl border border-blue-200 dark:border-blue-900">
              <p className="text-xs text-blue-700 dark:text-blue-400 font-medium mb-1">海外消費回饋</p>
              {isEditing ? (
                <div className="flex items-center">
                  <input 
                    type="number" step="0.1" 
                    className="w-full bg-background border border-blue-300 rounded-md px-2 py-1 text-lg font-bold text-blue-600 focus:outline-none"
                    value={editOverseasRate} 
                    onChange={e => setEditOverseasRate(Number(e.target.value))} 
                  />
                  <span className="ml-1 text-blue-600 font-bold">%</span>
                </div>
              ) : (
                <p className="text-2xl font-extrabold text-blue-600 dark:text-blue-400">{card.overseasBaseRate || 0}%</p>
              )}
            </div>
          </div>

          {isEditing && (
            <div className="flex justify-between items-center">
              {cardId.startsWith("custom_") ? (
                <button 
                  onClick={handleDeleteCard}
                  className="text-xs text-destructive hover:bg-destructive/10 px-3 py-1.5 rounded-md flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3 h-3" /> 刪除卡片
                </button>
              ) : (
                <div />
              )}
              <button 
                onClick={handleSaveRates}
                className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-full text-sm font-bold shadow-sm"
              >
                <Save className="w-4 h-4" /> 儲存卡片資訊
              </button>
            </div>
          )}

          {/* Rewards List */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-lg">指定通路/海外加碼</h3>
              {isEditing && !isAddingReward && (
                <button 
                  onClick={() => setIsAddingReward(true)}
                  className="text-xs text-primary bg-primary/10 px-3 py-1.5 rounded-full font-bold flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> 新增自訂加碼
                </button>
              )}
            </div>

            <div className="border border-border rounded-xl overflow-hidden bg-card">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted text-muted-foreground text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">通路/地區</th>
                    <th className="px-4 py-3 font-medium">支付方式</th>
                    <th className="px-4 py-3 font-medium text-right">總回饋</th>
                    {isEditing && <th className="px-4 py-3 w-10"></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {card.rewards.map((reward, idx) => {
                    // Check if it's an overseas reward to use overseasBaseRate, otherwise baseRate
                    const isOverseas = reward.storeId.startsWith('overseas:');
                    const base = isOverseas ? (card.overseasBaseRate || 0) : card.baseRate;
                    const totalRate = base + reward.extraRate;
                    
                    const isActivePlan = !reward.requiredPlan || card.selectedPlan === reward.requiredPlan;

                    return (
                      <tr key={reward.id || idx} className={`transition-colors ${!isActivePlan ? 'opacity-40 bg-muted/30' : 'hover:bg-muted/50'}`}>
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground flex items-center gap-1">
                            {getStoreName(reward.storeId, reward.storeCategory)}
                            {!isActivePlan && <span className="text-[9px] bg-muted-foreground/20 text-muted-foreground px-1 rounded">未生效</span>}
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-0.5 max-w-[120px] truncate" title={reward.description}>
                            {reward.description}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {getPaymentName(reward.paymentMethod)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="font-bold text-primary">{totalRate.toFixed(1)}%</div>
                          <div className="text-[10px] text-muted-foreground">
                            (基本{base}% + 加碼{reward.extraRate}%)
                          </div>
                        </td>
                        {isEditing && (
                          <td className="px-4 py-3 text-right">
                            <button 
                              onClick={() => deleteCardReward(cardId, reward.id)}
                              className="text-destructive p-1 hover:bg-destructive/10 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  
                  {isAddingReward && (
                    <tr className="bg-primary/5">
                      <td className="px-3 py-3" colSpan={4}>
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-xs font-bold text-muted-foreground">通路 / 地區</label>
                              <select 
                                className="w-full bg-background border border-border rounded-md px-2 py-1.5 text-sm"
                                value={newReward.storeId}
                                onChange={e => setNewReward({...newReward, storeId: e.target.value})}
                              >
                                <option value="all">所有通路</option>
                                <optgroup label="海外地區">
                                  <option value="overseas:JP">日本 (JP)</option>
                                  <option value="overseas:KR">韓國 (KR)</option>
                                  <option value="overseas:US">美國 (US)</option>
                                  <option value="overseas:EU">歐洲 (EU)</option>
                                </optgroup>
                                <optgroup label="本地店家">
                                  {mockStores.map(s => {
                                    const localized = getLocalizedStore(s, userNationality);
                                    return (
                                      <option key={s.id} value={s.id}>{localized.name}</option>
                                    );
                                  })}
                                </optgroup>
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label className="text-xs font-bold text-muted-foreground">支付方式</label>
                              <select 
                                className="w-full bg-background border border-border rounded-md px-2 py-1.5 text-sm"
                                value={newReward.paymentMethod}
                                onChange={e => setNewReward({...newReward, paymentMethod: e.target.value as PaymentMethod})}
                              >
                                <option value="all">不限</option>
                                {mobilePayments.map(m => (
                                  <option key={m.id} value={m.id}>{m.name}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1 col-span-2">
                              <label className="text-xs font-bold text-muted-foreground">描述 (例如: 需登錄、限額)</label>
                              <input 
                                type="text"
                                className="w-full bg-background border border-border rounded-md px-2 py-1.5 text-sm"
                                placeholder="自訂描述..."
                                value={newReward.description}
                                onChange={e => setNewReward({...newReward, description: e.target.value})}
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-xs font-bold text-muted-foreground">加碼 %</label>
                              <input 
                                type="number" step="0.1"
                                className="w-full bg-background border border-border rounded-md px-2 py-1.5 text-sm"
                                value={newReward.extraRate}
                                onChange={e => setNewReward({...newReward, extraRate: Number(e.target.value)})}
                              />
                            </div>
                            {card.plans && card.plans.length > 0 && (
                              <div className="space-y-1">
                                <label className="text-xs font-bold text-muted-foreground">限定權益方案</label>
                                <select 
                                  className="w-full bg-background border border-border rounded-md px-2 py-1.5 text-sm"
                                  value={newReward.requiredPlan || ''}
                                  onChange={e => setNewReward({...newReward, requiredPlan: e.target.value || undefined})}
                                >
                                  <option value="">不限定</option>
                                  {card.plans.map(p => (
                                    <option key={p} value={p}>{p}</option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                          <div className="flex justify-end gap-2 pt-2">
                            <button 
                              onClick={() => setIsAddingReward(false)}
                              className="px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted rounded-md"
                            >
                              取消
                            </button>
                            <button 
                              onClick={handleAddReward}
                              disabled={!newReward.description}
                              className="px-3 py-1.5 text-xs bg-primary text-primary-foreground rounded-md disabled:opacity-50"
                            >
                              確認新增
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {card.rewards.length === 0 && !isAddingReward && (
              <p className="text-sm text-muted-foreground text-center py-4">目前沒有特殊加碼資料</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

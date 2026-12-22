import { createClient } from '@/lib/supabase/client';
import { MobilePayment, PaymentMethod } from '@/data/mockData';
import type { CustomCard, ExploredStore } from '@/store/useCardStore';

export interface SyncableSettings {
  ownedCardIds: string[];
  ownedPaymentMethods: PaymentMethod[];
  customPaymentMethods: MobilePayment[];
  customCards: Record<string, CustomCard>;
  userNationality: string;
  strategyMode: 'amount' | 'uncapped' | 'max_rate';
  spendAmount: number;
  showFeedbackUI: boolean;
  searchRadius: number;
  searchResultLimit: number;
  manualFloor: number | null;
  exploredStores: ExploredStore[];
}

export interface CloudUserSettingsRow {
  user_id: string;
  settings: Partial<SyncableSettings>;
  updated_at: string;
}

export function extractSyncableSettings(state: SyncableSettings): SyncableSettings {
  return {
    ownedCardIds: state.ownedCardIds,
    ownedPaymentMethods: state.ownedPaymentMethods,
    customPaymentMethods: state.customPaymentMethods,
    customCards: state.customCards,
    userNationality: state.userNationality,
    strategyMode: state.strategyMode,
    spendAmount: state.spendAmount,
    showFeedbackUI: state.showFeedbackUI,
    searchRadius: state.searchRadius,
    searchResultLimit: state.searchResultLimit,
    manualFloor: state.manualFloor,
    exploredStores: state.exploredStores,
  };
}

export function serializeSyncableSettings(settings: SyncableSettings): string {
  return JSON.stringify(extractSyncableSettings(settings));
}

export async function fetchCloudUserSettings(
  userId: string
): Promise<{ settings: Partial<SyncableSettings>; updatedAt: number } | null> {
  const supabase = createClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('user_settings')
    .select('settings, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return null;
  }

  const row = data as Pick<CloudUserSettingsRow, 'settings' | 'updated_at'>;
  const updatedAt = row.updated_at ? new Date(row.updated_at).getTime() : Date.now();
  return {
    settings: row.settings || {},
    updatedAt: Number.isNaN(updatedAt) ? Date.now() : updatedAt,
  };
}

export async function upsertCloudUserSettings(
  userId: string,
  settings: SyncableSettings
): Promise<number> {
  const supabase = createClient();
  if (!supabase) {
    throw new Error('Supabase 尚未設定');
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabase.from('user_settings').upsert(
    {
      user_id: userId,
      settings: extractSyncableSettings(settings),
      updated_at: nowIso,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(error.message);
  }

  return new Date(nowIso).getTime();
}


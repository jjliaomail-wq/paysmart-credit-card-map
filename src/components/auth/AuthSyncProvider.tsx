'use client';

import { useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import { serializeSyncableSettings } from '@/lib/supabase/settingsSync';
import { useCardStore } from '@/store/useCardStore';

export function AuthSyncProvider() {
  const lastSnapshotRef = useRef<string>('');
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    lastSnapshotRef.current = serializeSyncableSettings(useCardStore.getState());

    const unsubscribeStore = useCardStore.subscribe((state) => {
      const nextSnapshot = serializeSyncableSettings(state);
      if (nextSnapshot === lastSnapshotRef.current) return;

      lastSnapshotRef.current = nextSnapshot;

      // 若正在套用雲端設定，不觸發反向推送
      if (state.syncStatus === 'syncing') return;

      state.bumpSettingsUpdatedAt();

      if (!state.authUser) return;

      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = setTimeout(() => {
        void useCardStore.getState().syncWithCloud('push');
      }, 800);
    });

    const supabase = createClient();
    if (!supabase) {
      return () => {
        unsubscribeStore();
        if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      };
    }

    let mounted = true;
    let activeUserId: string | null = useCardStore.getState().authUser?.id ?? null;

    const handleUserSession = async (user: { id: string; email?: string | null } | null) => {
      if (!mounted) return;
      const store = useCardStore.getState();

      if (!user) {
        activeUserId = null;
        store.setAuthUser(null);
        return;
      }

      const isNewUser = activeUserId !== user.id;
      activeUserId = user.id;
      store.setAuthUser({ id: user.id, email: user.email ?? null });

      if (isNewUser) {
        await store.syncWithCloud('auto');
        void store.fetchUserPoints();
        void store.fetchStoreSubmissions();
        lastSnapshotRef.current = serializeSyncableSettings(useCardStore.getState());
      }
    };

    void supabase.auth.getUser().then(({ data }) => {
      void handleUserSession(data.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void handleUserSession(session?.user ?? null);
    });

    return () => {
      mounted = false;
      unsubscribeStore();
      subscription.unsubscribe();
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, []);

  return null;
}


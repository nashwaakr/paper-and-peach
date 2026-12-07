'use client';
import { useEffect, useSyncExternalStore } from 'react';

/** Minimal tipe store zustand yang memakai middleware persist + skipHydration. */
interface PersistedStore {
  persist: {
    hasHydrated: () => boolean;
    rehydrate: () => Promise<void> | void;
    onFinishHydration: (fn: () => void) => () => void;
  };
}

/**
 * Store persist dibaca dari localStorage hanya di browser. Hook ini mengembalikan
 * `true` setelah data selesai dimuat, supaya HTML server dan client tetap sama
 * (tidak ada hydration mismatch).
 */
export function useHydrated(store: PersistedStore) {
  const hydrated = useSyncExternalStore(
    (onChange) => store.persist.onFinishHydration(onChange),
    () => store.persist.hasHydrated(),
    () => false
  );
  useEffect(() => {
    if (!store.persist.hasHydrated()) store.persist.rehydrate();
  }, [store]);
  return hydrated;
}

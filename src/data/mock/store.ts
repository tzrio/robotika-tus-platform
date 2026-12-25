"use client";

import * as React from "react";

/**
 * Tiny SSR-safe client store for mock data (Phase 3).
 * Keeps state in memory + localStorage so CRUD operations persist across
 * client-side route transitions. Replaced by server actions + Postgres in Phase 4.
 */
export function createMockStore<T>(storageKey: string, initial: T) {
  const listeners = new Set<() => void>();
  let memory: T = initial;
  let hydrated = false;

  function read(): T {
    if (typeof window === "undefined") return initial;
    if (!hydrated) {
      hydrated = true;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) memory = JSON.parse(raw) as T;
      } catch {
        memory = initial;
      }
    }
    return memory;
  }

  function write(updater: T | ((prev: T) => T)) {
    const prev = read();
    memory = typeof updater === "function" ? (updater as (p: T) => T)(prev) : updater;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(memory));
      } catch {
        // ignore quota errors in mock mode
      }
    }
    listeners.forEach((l) => l());
  }

  function reset() {
    write(initial);
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function useStore(): [T, (updater: T | ((prev: T) => T)) => void, () => void] {
    const value = React.useSyncExternalStore(subscribe, read, () => initial);
    return [value, write, reset];
  }

  return { read, write, reset, useStore };
}

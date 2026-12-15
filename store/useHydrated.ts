"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * False during the server render and the first client render, true after.
 * Use it before showing anything read from saved progress, so the server
 * HTML (which has no progress) matches the first client render.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

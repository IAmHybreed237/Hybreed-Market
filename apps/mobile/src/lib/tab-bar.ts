import { useSyncExternalStore } from "react";

let hidden = false;
const listeners = new Set<() => void>();

export function setTabBarHidden(value: boolean) {
  if (hidden === value) return;
  hidden = value;
  listeners.forEach(l => l());
}

export function useTabBarHidden() {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => hidden,
  );
}

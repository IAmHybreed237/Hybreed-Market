import type { HistoryItem } from "./data";

/**
 * Hand-off between the returns picker sheet and the reason-selection page:
 * the picker is a sheet inside /returns, so params can't flow through the
 * router — park the chosen item here for the next screen to read once.
 */
let pendingItem: HistoryItem | null = null;

export const setPendingReturnItem = (item: HistoryItem) => {
  pendingItem = item;
};

export const getPendingReturnItem = (): HistoryItem | null => pendingItem;

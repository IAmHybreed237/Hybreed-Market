import { useCallback, useEffect, useState } from "react";
import { trackLike, trackUnlike } from "./analytics";
import { onAuthChange } from "./api";
import {
  addToWishlist,
  getWishlistIds,
  removeFromWishlist,
} from "./data";

/**
 * Shared wishlist state for product-card hearts.
 * The id set is cached module-wide and every mounted card subscribes, so a
 * heart tapped in one place (search, seller page, home) shows up everywhere —
 * including the Favorites tab, which reads the same /store/wishlist endpoint.
 */
let ids: Set<string> | null = null;
let inflight: Promise<Set<string> | null> | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(l => l());

const ensureLoaded = (): Promise<Set<string> | null> => {
  if (ids) return Promise.resolve(ids);
  inflight ??= getWishlistIds().then(res => {
    ids = res ? new Set(res) : null;
    inflight = null;
    notify();
    return ids;
  });
  return inflight;
};

/** Drop the cache so the next consumer refetches (e.g. after sign-in). */
export const invalidateWishlistCache = () => {
  ids = null;
  notify();
};

// a different (or no) customer means a different wishlist
onAuthChange(() => {
  inflight = null;
  invalidateWishlistCache();
  void ensureLoaded();
});

/** Keep the cache in sync when wishlist changes happen outside the hook
 *  (favorites page removals, cart "save for later"). */
export const wishlistAddLocal = (id: string) => {
  ids?.add(id);
  notify();
};
export const wishlistRemoveLocal = (id: string) => {
  ids?.delete(id);
  notify();
};

export const useWishlist = (productId?: string) => {
  const [liked, setLiked] = useState(
    () => !!(productId && ids?.has(productId)),
  );

  useEffect(() => {
    if (!productId) return;
    const sync = () => setLiked(ids?.has(productId) ?? false);
    listeners.add(sync);
    void ensureLoaded();
    return () => {
      listeners.delete(sync);
    };
  }, [productId]);

  /** Optimistic toggle. Resolves false when the wishlist is unreachable
   *  (guest or error) so callers can prompt sign-in instead. */
  const toggle = useCallback(async (): Promise<boolean> => {
    if (!productId) return false;
    const set = await ensureLoaded();
    if (!set) return false;
    const next = !set.has(productId);
    const revert = () => {
      if (next) set.delete(productId);
      else set.add(productId);
      notify();
    };
    if (next) set.add(productId);
    else set.delete(productId);
    notify();
    (next ? addToWishlist : removeFromWishlist)(productId).catch(revert);
    // behavioral signal — server enriches categories/seller from the product id
    if (next) trackLike({ id: productId });
    else trackUnlike(productId);
    return true;
  }, [productId]);

  return { liked, toggle };
};

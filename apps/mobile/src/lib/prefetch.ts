import { Image } from "expo-image";
import { mediaAsset, type Product } from "./data";

/**
 * Warm the image cache for a set of URLs in parallel and resolve once they are
 * all cached — or after `maxMs`, whichever comes first. The timeout keeps a
 * slow network from ever blocking the UI: content shows anyway, just staggered.
 */
export const prefetchAll = (
  urls: (string | null | undefined)[],
  maxMs = 1800,
): Promise<void> => {
  const list = [...new Set(urls.filter((u): u is string => !!u))];
  if (!list.length) return Promise.resolve();
  return Promise.race([
    Promise.allSettled(list.map(u => Image.prefetch(u))).then(() => undefined),
    new Promise<void>(r => setTimeout(r, maxMs)),
  ]);
};

/** The exact URL each product card requests for its first (visible) image. */
export const productCardUrls = (products: Product[]) =>
  products.map(p => {
    const first = p.images?.map(i => i.url).filter(Boolean)[0] ?? p.thumbnail;
    return first ? mediaAsset(first, "card") : undefined;
  });

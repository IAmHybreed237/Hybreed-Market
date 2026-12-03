import AsyncStorage from "@react-native-async-storage/async-storage";

// Port of storefront lib/behavior.ts — AsyncStorage instead of localStorage.

const KEY = "hb_behavior";
const MAX_VIEWS = 24;
const MAX_SEARCHES = 20;

export type ViewInfo = {
  title: string;
  handle: string;
  image?: string;
  price?: number | null;
};
type View = { id: string; cats: string[]; at: number; info?: ViewInfo };
type Behavior = { views: View[]; searches: string[]; cats: Record<string, number> };

const empty: Behavior = { views: [], searches: [], cats: {} };

const read = async (): Promise<Behavior> => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...empty, ...JSON.parse(raw) } : empty;
  } catch {
    return empty;
  }
};

const write = async (b: Behavior) => {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(b));
  } catch {}
};

/** Record a product view — bumps its categories in the profile. */
export const trackView = async (
  productId: string,
  categoryIds: string[] = [],
  info?: ViewInfo,
) => {
  const b = await read();
  b.views = [
    { id: productId, cats: categoryIds, at: Date.now(), info },
    ...b.views.filter(v => v.id !== productId),
  ].slice(0, MAX_VIEWS);
  for (const c of categoryIds) b.cats[c] = (b.cats[c] || 0) + 1;
  await write(b);
};

export const trackSearch = async (term: string) => {
  if (!term.trim()) return;
  const b = await read();
  b.searches = [
    term.trim(),
    ...b.searches.filter(s => s !== term.trim()),
  ].slice(0, MAX_SEARCHES);
  await write(b);
};

export const getSearches = async (n = 10): Promise<string[]> =>
  (await read()).searches.slice(0, n);

export const removeSearch = async (term: string) => {
  const b = await read();
  b.searches = b.searches.filter(s => s !== term);
  await write(b);
};

/** Category affinity profile: category id -> weighted view count. */
export const getCategoryAffinity = async (): Promise<Record<string, number>> =>
  (await read()).cats;

export const getRecentProducts = async (n = 10): Promise<ViewInfo[]> =>
  (await read())
    .views.slice(0, n)
    .map(v => v.info)
    .filter((i): i is ViewInfo => Boolean(i?.handle));

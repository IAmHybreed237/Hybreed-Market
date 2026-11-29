import { Image } from "react-native";
import type { Cart, Category, Offer, Product, Region } from "./data";

export const demoMode = process.env.EXPO_PUBLIC_DATA_MODE !== "live";

// UI fixtures only. These prices, products and cart entries are never used for payments.
export const demoRegion: Region = {
  id: "demo-cm",
  name: "Cameroon",
  currency_code: "xaf",
  countries: [{ iso_2: "cm" }],
};

export const demoCategories: Category[] = [
  { id: "demo-hair", name: "Hair & Beauty", handle: "hair-beauty" },
  { id: "demo-fashion", name: "Fashion", handle: "fashion" },
  { id: "demo-tech", name: "Electronics", handle: "electronics" },
];

export const demoProducts: Product[] = [
  {
    id: "demo-1",
    handle: "demo-braided-wig",
    title: "Braided wig",
    description: "Sample listing for layout preview. Not available for purchase.",
    categories: [demoCategories[0]],
    variants: [{ id: "demo-variant-1", title: "Default", prices: [{ amount: 18500, currency_code: "xaf" }] }],
  },
  {
    id: "demo-2",
    handle: "demo-crossbody-bag",
    title: "Crossbody bag",
    description: "Sample listing for layout preview. Not available for purchase.",
    categories: [demoCategories[1]],
    variants: [{ id: "demo-variant-2", title: "Default", prices: [{ amount: 12000, currency_code: "xaf" }] }],
  },
  {
    id: "demo-3",
    handle: "demo-wireless-headphones",
    title: "Wireless headphones",
    description: "Sample listing for layout preview. Not available for purchase.",
    categories: [demoCategories[2]],
    variants: [{ id: "demo-variant-3", title: "Default", prices: [{ amount: 25000, currency_code: "xaf" }] }],
  },
  {
    id: "demo-4",
    handle: "demo-cotton-shirt",
    title: "Cotton shirt",
    description: "Sample listing for layout preview. Not available for purchase.",
    categories: [demoCategories[1]],
    variants: [{ id: "demo-variant-4", title: "Default", prices: [{ amount: 8500, currency_code: "xaf" }] }],
  },
];

// Second hand fixtures — Cameroon-flavoured used listings for layout testing.
// Only surfaced in dev builds when the live catalog has no secondhand items.
const secondhandCategories: Category[] = [
  { id: "demo-sh-phones", name: "Phones", handle: "phones" },
  { id: "demo-sh-shoes", name: "Shoes", handle: "shoes" },
  { id: "demo-sh-fashion", name: "Fashion", handle: "fashion" },
  { id: "demo-sh-home", name: "Home & Living", handle: "home-living" },
  { id: "demo-sh-beauty", name: "Hair & Beauty", handle: "hair-beauty" },
];

// bundled assets resolved to URIs so they flow through mediaAsset untouched
const img = (asset: number) => Image.resolveAssetSource(asset)?.uri;
const SH_IMG = {
  phones: img(require("../../assets/img/categories/phones.png")),
  sneakers: img(require("../../assets/img/categories/sneakers.png")),
  boots: img(require("../../assets/img/categories/boots.png")),
  shirt: img(require("../../assets/img/categories/shirt.png")),
  hair: img(require("../../assets/img/categories/hair-beauty.png")),
  home: img(require("../../assets/img/categories/home-living.png")),
  electronics: img(require("../../assets/img/categories/electronics.png")),
};

export const demoSecondhand: Product[] = [
  {
    id: "demo-sh-1",
    handle: "demo-sh-iphone-11",
    title: "iPhone 11, 64GB",
    thumbnail: SH_IMG.phones,
    description: "Sample second hand listing. Not available for purchase.",
    categories: [secondhandCategories[0]],
    variants: [
      { id: "demo-sh-v1", title: "Default", prices: [{ amount: 90000, currency_code: "xaf" }] },
    ],
    seller: { id: "demo-sh-s1", name: "Taku Brandon", is_premium: true },
    metadata: { condition: "Used – Good", brand: "Apple", rating: 4.6, reviews: 12 },
  },
  {
    id: "demo-sh-2",
    handle: "demo-sh-galaxy-a12",
    title: "Samsung Galaxy A12",
    thumbnail: SH_IMG.phones,
    description: "Sample second hand listing. Not available for purchase.",
    categories: [secondhandCategories[0]],
    variants: [
      { id: "demo-sh-v2", title: "Default", prices: [{ amount: 45000, currency_code: "xaf" }] },
    ],
    seller: { id: "demo-sh-s2", name: "Nfor Emilia" },
    metadata: { condition: "Used – Fair", brand: "Samsung" },
  },
  {
    id: "demo-sh-3",
    handle: "demo-sh-leather-loafers",
    title: "Men's leather loafers, size 43",
    thumbnail: SH_IMG.boots,
    description: "Sample second hand listing. Not available for purchase.",
    categories: [secondhandCategories[1]],
    variants: [
      { id: "demo-sh-v3", title: "Default", prices: [{ amount: 12500, currency_code: "xaf" }] },
    ],
    seller: { id: "demo-sh-s8", name: "Etoundi Marcel", is_premium: true },
    metadata: { condition: "Used – Like new", rating: 4.8, reviews: 21 },
  },
  {
    id: "demo-sh-4",
    handle: "demo-sh-ankara-gown",
    title: "Ankara two-piece gown",
    thumbnail: SH_IMG.shirt,
    description: "Sample second hand listing. Not available for purchase.",
    categories: [secondhandCategories[2]],
    variants: [
      { id: "demo-sh-v4", title: "Default", prices: [{ amount: 18000, currency_code: "xaf" }] },
    ],
    seller: { id: "demo-sh-s4", name: "Manka'a Solange" },
    metadata: { condition: "Used – Good", rating: 4.9, reviews: 8 },
  },
  {
    id: "demo-sh-5",
    handle: "demo-sh-braided-wig-26",
    title: "Braided wig, 26 inches",
    thumbnail: SH_IMG.hair,
    description: "Sample second hand listing. Not available for purchase.",
    categories: [secondhandCategories[4]],
    variants: [
      { id: "demo-sh-v5", title: "Default", prices: [{ amount: 9500, currency_code: "xaf" }] },
    ],
    seller: { id: "demo-sh-s5", name: "Eyong Blessing" },
    metadata: { condition: "Used – Good" },
  },
  {
    id: "demo-sh-6",
    handle: "demo-sh-tiger-generator",
    title: "Tiger generator, 1.5kva",
    thumbnail: SH_IMG.electronics,
    description: "Sample second hand listing. Not available for purchase.",
    categories: [secondhandCategories[3]],
    variants: [
      { id: "demo-sh-v6", title: "Default", prices: [{ amount: 55000, currency_code: "xaf" }] },
    ],
    seller: { id: "demo-sh-s6", name: "Fon Derick", is_premium: true },
    metadata: { condition: "Refurbished", brand: "Tiger", rating: 4.4, reviews: 17 },
  },
  {
    id: "demo-sh-7",
    handle: "demo-sh-centre-table",
    title: "Wooden centre table",
    thumbnail: SH_IMG.home,
    description: "Sample second hand listing. Not available for purchase.",
    categories: [secondhandCategories[3]],
    variants: [
      { id: "demo-sh-v7", title: "Default", prices: [{ amount: 25000, currency_code: "xaf" }] },
    ],
    seller: { id: "demo-sh-s7", name: "Ngum Cynthia" },
    metadata: { condition: "Used – Good" },
  },
  {
    id: "demo-sh-8",
    handle: "demo-sh-air-force",
    title: "Nike Air Force 1, white, size 42",
    thumbnail: SH_IMG.sneakers,
    description: "Sample second hand listing. Not available for purchase.",
    categories: [secondhandCategories[1]],
    variants: [
      { id: "demo-sh-v8", title: "Default", prices: [{ amount: 22000, currency_code: "xaf" }] },
    ],
    seller: { id: "demo-sh-s8", name: "Etoundi Marcel", is_premium: true },
    metadata: { condition: "Used – Fair", brand: "Nike", rating: 4.2, reviews: 9 },
  },
  {
    id: "demo-sh-9",
    handle: "demo-sh-dining-chairs",
    title: "Dining chairs, set of 4",
    thumbnail: SH_IMG.home,
    description: "Sample second hand listing. Not available for purchase.",
    categories: [secondhandCategories[3]],
    variants: [
      { id: "demo-sh-v9", title: "Default", prices: [{ amount: 30000, currency_code: "xaf" }] },
    ],
    seller: { id: "demo-sh-s7", name: "Ngum Cynthia" },
    metadata: { condition: "Used – Good", rating: 4.5, reviews: 6 },
  },
];

export const demoOffers: Offer[] = demoProducts.map((product, index) => ({
  id: `demo-offer-${index + 1}`,
  product_id: product.id,
  variant_id: product.variants?.[0]?.id,
  inventory_quantity: 5,
  calculated_price: {
    calculated_amount: product.variants?.[0]?.prices?.[0]?.amount ?? 0,
    currency_code: "xaf",
  },
}));

export const emptyDemoCart = (): Cart => ({ id: "demo-cart", items: [], total: 0, subtotal: 0 });

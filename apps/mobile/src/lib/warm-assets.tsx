import React, { useEffect, useState } from "react";
import { Image, View } from "react-native";

/**
 * Bundled PNGs used by the heaviest icon screens (catalog tiles, feature art,
 * common chrome). RN only decodes a bundled image on first draw, so we mount
 * each once at 1px offscreen during idle — after that every screen paints
 * them instantly from the decoded cache.
 */
const WARM: number[] = [
  // catalog feature + partner art
  require("../../assets/img/catalog/second-hand.png"),
  require("../../assets/img/catalog/deals.png"),
  require("../../assets/img/catalog/my-hybreed.png"),
  require("../../assets/img/catalog/mascot-gift.png"),
  require("../../assets/img/catalog/beauty.png"),
  require("../../assets/img/catalog/hyve.webp"),
  require("../../assets/img/catalog/hero-finds.png"),
  // category tiles
  require("../../assets/img/catalog/women.png"),
  require("../../assets/img/catalog/shoes.png"),
  require("../../assets/img/catalog/kids.png"),
  require("../../assets/img/catalog/phones.png"),
  require("../../assets/img/catalog/electronics.png"),
  require("../../assets/img/catalog/business.png"),
  require("../../assets/img/catalog/sneakers.png"),
  require("../../assets/img/catalog/men.png"),
  require("../../assets/img/catalog/sports.png"),
  require("../../assets/img/catalog/home-living.png"),
  require("../../assets/img/catalog/services.png"),
  require("../../assets/img/catalog/protection.png"),
  require("../../assets/img/catalog/gift.png"),
  require("../../assets/img/catalog/hair-beauty.png"),
  require("../../assets/img/catalog/accessories.png"),
  require("../../assets/img/catalog/wishlist.png"),
  require("../../assets/img/catalog/job.png"),
  require("../../assets/img/catalog/bottle-pouch.png"),
  require("../../assets/img/catalog/parcel.png"),
  require("../../assets/img/catalog/sweater.png"),
  require("../../assets/img/catalog/coat.png"),
  // minis + shared chrome
  require("../../assets/img/catalog/mini-blocks.png"),
  require("../../assets/img/catalog/mini-backpack.png"),
  require("../../assets/img/catalog/mini-roller.png"),
  require("../../assets/img/icons/camera-search.png"),
  require("../../assets/img/wallet-icon.png"),
];

export const WarmAssets = () => {
  const [mounted, setMounted] = useState(true);
  useEffect(() => {
    // one decode pass, then unmount — the cache keeps the bitmaps
    const t = setTimeout(() => setMounted(false), 3000);
    return () => clearTimeout(t);
  }, []);
  if (!mounted) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: -50,
        top: -50,
        width: 1,
        height: 1,
        opacity: 0,
        overflow: "hidden",
      }}
    >
      {WARM.map((src, i) => (
        <Image key={i} source={src} style={{ width: 1, height: 1 }} />
      ))}
    </View>
  );
};

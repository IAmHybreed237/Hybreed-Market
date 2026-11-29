import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { MobileProductCard } from "./MobileProductCard";
import { getRegion, listProducts, type Product } from "../lib/data";

const BEHAVIOR_KEY = "hb_behavior";

/** Only renders when the user has browsed categories. Reads the local
 *  behavior record (written by trackView on every PDP visit) — the original
 *  hybreed_top_categories key was never written anywhere, so this shelf
 *  could never appear. */
export const ForYouShelf = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const { width } = useWindowDimensions();
  const cardW = (width - 12) / 2;

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(BEHAVIOR_KEY);
        const behavior = raw ? JSON.parse(raw) : null;
        const catCounts: Record<string, number> = behavior?.cats ?? {};
        const cats = Object.entries(catCounts)
          .sort((a, b) => b[1] - a[1])
          .map(([id]) => id);
        if (!cats.length) return;

        const region = await getRegion();
        if (!region) return;

        const res = await listProducts({
          regionId: region.id,
          limit: 10,
          categoryId: cats[0],
        });
        if (!active) return;
        setProducts(res.products);
      } catch {
        // stay hidden on failure, same as web
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!products.length) return null;

  return (
    <View style={styles.section}>
      <View style={styles.grid}>
        {products.map(p => (
          <MobileProductCard key={p.id} product={p} cardWidth={cardW} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  section: { paddingHorizontal: 4, marginTop: 24 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
});

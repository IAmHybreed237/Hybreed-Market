import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Link } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { theme } from "../theme";
import { useT } from "../lib/i18n";
import {
  formatPrice,
  getProductImage,
  getProductPrice,
  type Product,
  mediaAsset,
} from "../lib/data";
import { shortProductName } from "../lib/product-name";

export const ProductCard = ({
  product,
  style,
}: {
  product: Product;
  style?: object;
}) => {
  const t = useT();
  const image = getProductImage(product);
  const { amount, currency } = getProductPrice(product);

  return (
    <Link href={`/product/${product.handle}`} asChild>
      <Pressable style={StyleSheet.flatten([styles.card, style])}>
        <View style={styles.imageWrap}>
          {image ? (
            <Image
              source={{ uri: mediaAsset(image, "card") }}
              style={styles.image}
              contentFit="cover"
              transition={150}
              recyclingKey={product.id}
            />
          ) : (
            <View style={[styles.image, styles.imagePlaceholder]}>
              <Ionicons name="image-outline" size={28} color={theme.colors.textTertiary} />
            </View>
          )}
          {product.best_price && (
            <View style={styles.bestBadge}>
              <Text style={styles.bestBadgeText}>{t("mpc.best_price_badge")}</Text>
            </View>
          )}
        </View>
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={2}>
            {shortProductName(product.title)}
          </Text>
          {product.seller?.name ? (
            <View style={styles.sellerRow}>
              <Ionicons name="storefront-outline" size={11} color={theme.colors.textTertiary} />
              <Text style={styles.seller} numberOfLines={1}>
                {product.seller.name}
              </Text>
            </View>
          ) : null}
          <Text style={styles.price}>{formatPrice(amount, currency)}</Text>
        </View>
      </Pressable>
    </Link>
  );
};

export const ProductRow = ({ product }: { product: Product }) => {
  const t = useT();
  const image = getProductImage(product);
  const { amount, currency } = getProductPrice(product);

  return (
    <Link href={`/product/${product.handle}`} asChild>
      <Pressable style={styles.row}>
        <View style={styles.rowImageWrap}>
          {image ? (
            <Image
              source={{ uri: mediaAsset(image, "thumb") }}
              style={styles.rowImage}
              contentFit="cover"
              transition={150}
              recyclingKey={product.id}
            />
          ) : (
            <View style={[styles.rowImage, styles.imagePlaceholder]}>
              <Ionicons name="image-outline" size={20} color={theme.colors.textTertiary} />
            </View>
          )}
        </View>
        <View style={styles.rowInfo}>
          <Text style={styles.rowTitle} numberOfLines={2}>
            {shortProductName(product.title)}
          </Text>
          {product.seller?.name ? (
            <Text style={styles.seller} numberOfLines={1}>
              {product.seller.name}
            </Text>
          ) : null}
          <Text style={styles.price}>{formatPrice(amount, currency)}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
      </Pressable>
    </Link>
  );
};

export const SectionHeader = ({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {action ? (
      <Pressable onPress={onAction} hitSlop={8}>
        <Text style={styles.sectionAction}>{action}</Text>
      </Pressable>
    ) : null}
  </View>
);

export const ProductGridSkeleton = ({ count = 6 }: { count?: number }) => (
  <View style={styles.grid}>
    {Array.from({ length: count }).map((_, i) => (
      <View key={i} style={[styles.card, { width: "48.5%" }]}>
        <View style={[styles.image, styles.skeleton]} />
        <View style={styles.info}>
          <View style={[styles.skeletonLine, { width: "90%" }]} />
          <View style={[styles.skeletonLine, { width: "55%" }]} />
          <View style={[styles.skeletonLine, { width: "35%" }]} />
        </View>
      </View>
    ))}
  </View>
);

export const LoadingSpinner = ({ label }: { label?: string }) => (
  <View style={styles.center}>
    <ActivityIndicator size="large" color={theme.colors.primary} />
    {label ? <Text style={styles.loadingLabel}>{label}</Text> : null}
  </View>
);

export const EmptyState = ({
  icon = "bag-outline",
  title,
  subtitle,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
}) => (
  <View style={styles.center}>
    <Ionicons name={icon} size={48} color={theme.colors.textTertiary} />
    <Text style={styles.emptyTitle}>{title}</Text>
    {subtitle ? <Text style={styles.emptySubtitle}>{subtitle}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
    overflow: "hidden",
    marginBottom: 12,
  },
  imageWrap: { position: "relative" },
  image: { width: "100%", aspectRatio: 1, backgroundColor: theme.colors.backgroundSecondary },
  imagePlaceholder: { alignItems: "center", justifyContent: "center" },
  bestBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  bestBadgeText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  info: { padding: 10, gap: 3 },
  title: { fontSize: 13, fontWeight: "600", color: theme.colors.text, lineHeight: 17 },
  sellerRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  seller: { fontSize: 11, color: theme.colors.textSecondary, flexShrink: 1 },
  price: { fontSize: 14, fontWeight: "800", color: theme.colors.text, marginTop: 2 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
    padding: 10,
    gap: 10,
    marginBottom: 10,
  },
  rowImageWrap: { width: 72, height: 72, borderRadius: theme.radius.sm, overflow: "hidden" },
  rowImage: { width: 72, height: 72, backgroundColor: theme.colors.backgroundSecondary },
  rowInfo: { flex: 1, gap: 3 },
  rowTitle: { fontSize: 14, fontWeight: "600", color: theme.colors.text },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: theme.colors.text },
  sectionAction: { fontSize: 13, fontWeight: "600", color: theme.colors.primary },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  skeleton: { backgroundColor: theme.colors.backgroundSecondary },
  skeletonLine: {
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.backgroundSecondary,
    marginVertical: 3,
  },
  center: { alignItems: "center", justifyContent: "center", paddingVertical: 48, gap: 10 },
  loadingLabel: { fontSize: 13, color: theme.colors.textSecondary },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: theme.colors.text },
  emptySubtitle: { fontSize: 13, color: theme.colors.textSecondary, textAlign: "center" },
});

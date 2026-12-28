import { router, useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import React, { useCallback, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  createAnimatedComponent,
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { CssGradient } from "./CssGradient";
import { LanguageMenu } from "./LanguageMenu";
import { useT } from "../lib/i18n";
import {
  getNotifications,
  getSiteFlags,
  mediaAsset,
} from "../lib/data";
import { startImageSearch } from "../lib/imageSearch";
import { activeFlag, defaultFlag, flagGradient } from "../lib/flags";
import {
  getLocationState,
  subscribeLocation,
  setManualCity,
  detectCityFromGps,
  initLocation,
  KNOWN_CITIES,
} from "../lib/location";

const AnimatedView = createAnimatedComponent(View as any);

const designerImg = require("../../assets/img/offers/designer.png");
const cameraImg = require("../../assets/img/icons/camera-search.png");

const MapPinIcon = ({ size = 15 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"
      stroke="#FFFFFF"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx={12} cy={10} r={3} stroke="#FFFFFF" strokeWidth={1.8} />
  </Svg>
);

const ArrowDownIcon = ({ size = 12 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 4.25C12.4142 4.25 12.75 4.58579 12.75 5V17.1893L18.4697 11.4697C18.7626 11.1768 19.2374 11.1768 19.5303 11.4697C19.8232 11.7626 19.8232 12.2374 19.5303 12.5303L12.5303 19.5303C12.2374 19.8232 11.7626 19.8232 11.4697 19.5303L4.46967 12.5303C4.17678 12.2374 4.17678 11.7626 4.46967 11.4697C4.76256 11.1768 5.23744 11.1768 5.53033 11.4697L11.25 17.1893V5C11.25 4.58579 11.5858 4.25 12 4.25Z"
      fill="#FFFFFF"
    />
  </Svg>
);

const BellIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path
      d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"
      stroke="#FFFFFF"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M13.7 21a2 2 0 0 1-3.4 0"
      stroke="#FFFFFF"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const SearchIcon = ({ size = 22 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M11 3.75C6.99594 3.75 3.75 6.99594 3.75 11C3.75 15.0041 6.99594 18.25 11 18.25C15.0041 18.25 18.25 15.0041 18.25 11C18.25 6.99594 15.0041 3.75 11 3.75Z"
      stroke="#2563EB"
    />
    <Path
      d="M16.1697 16.1697C16.4626 15.8768 16.9374 15.8768 17.2303 16.1697L21.5303 20.4697C21.8232 20.7626 21.8232 21.2374 21.5303 21.5303C21.2374 21.8232 20.7626 21.8232 20.4697 21.5303L16.1697 17.2303C15.8768 16.9374 15.8768 16.4626 16.1697 16.1697Z"
      fill="#2563EB"
    />
  </Svg>
);

const HEADER_GRADIENT = {
  angle: 97.26,
  stops: [
    { offset: 0, color: "#2563eb" },
    { offset: 0.35, color: "#1d4ed8" },
    { offset: 0.75, color: "#6d28d9" },
    { offset: 1, color: "#8b33ef" },
  ],
};

export const AppHeader = ({
  scrollY,
  onExpandedHeight,
}: {
  scrollY: SharedValue<number>;
  onExpandedHeight?: (height: number) => void;
}) => {
  const insets = useSafeAreaInsets();
  const t = useT();
  // live city: re-renders when GPS/manual selection resolves
  const [, setLocTick] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  React.useEffect(() => {
    void initLocation();
    return subscribeLocation(() => setLocTick(t => t + 1));
  }, []);
  const loc = getLocationState();
  const [unread, setUnread] = useState(0);
  const [promo, setPromo] = useState<{
    key: string;
    label: string;
    image?: string;
    color1?: string;
    color2?: string;
  } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getNotifications().then((res) => {
        if (alive) setUnread(res.unread_count);
      });
      getSiteFlags().then((flags) => {
        if (!alive) return;
        const live = activeFlag(flags);
        const fallback = defaultFlag(flags);
        const shown = live ?? fallback;
        setPromo(
          shown
            ? {
                key: shown.key,
                label: shown.label ?? "Offers",
                image: shown.image,
                color1: shown.color1,
                color2: shown.color2,
              }
            : null
        );
      });
      return () => {
        alive = false;
      };
    }, [])
  );

  // prog: 0 = fully expanded, 1 = fully retracted (web: (scrollY - 8) / 150)
  const prog = useDerivedValue(() =>
    Math.min(Math.max((scrollY.value - 8) / 150, 0), 1)
  );

  const row1Style = useAnimatedStyle(() => ({
    maxHeight: (1 - prog.value) * 44,
    opacity: 1 - prog.value,
    paddingTop: (1 - prog.value) * 8,
  }));

  const row3Style = useAnimatedStyle(() => ({
    maxHeight: (1 - prog.value) * 44,
    opacity: 1 - prog.value,
    paddingTop: (1 - prog.value) * 2,
    paddingBottom: (1 - prog.value) * 2,
  }));

  const measure = useCallback(
    (e: { nativeEvent: { layout: { height: number } } }) => {
      onExpandedHeight?.(e.nativeEvent.layout.height);
    },
    [onExpandedHeight]
  );

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <View style={styles.shell}>
        <CssGradient
          angle={HEADER_GRADIENT.angle}
          stops={flagGradient(promo?.color1, promo?.color2, HEADER_GRADIENT.stops)}
        />
        <View style={[styles.blackOverlay, { backgroundColor: "rgba(0,0,0,0.05)" }]} />
        <View
          style={[
            styles.container,
            { paddingTop: insets.top + 12 },
          ]}
          onLayout={measure}
        >
          {/* Row 1 - location + bell: retracts on scroll down */}
          <AnimatedView style={[styles.row1, row1Style]}>
            <View style={styles.row1Inner}>
              <Pressable
                style={styles.locationBtn}
                onPress={() => setPickerOpen(true)}
                accessibilityLabel={t("hdr.choose_loc")}
              >
                <MapPinIcon />
                <Text style={styles.locationText}>
                  {loc.city ? `${loc.city}, ${t("header.country")}` : t("header.choose_location")}
                </Text>
                <ArrowDownIcon />
              </Pressable>
              <View style={styles.headerActions}>
                <LanguageMenu />
                <Pressable
                  style={styles.bellWrap}
                  onPress={() => router.push("/notifications")}
                  accessibilityLabel={t("hdr.notifs")}
                >
                  <BellIcon />
                  {unread > 0 && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {unread > 9 ? "9+" : unread}
                      </Text>
                    </View>
                  )}
                </Pressable>
              </View>
            </View>
          </AnimatedView>

          {/* Row 2 - search: always visible */}
          <View style={styles.searchRow}>
            <Pressable
              style={styles.searchBox}
              onPress={() => router.push("/search-input")}
              accessibilityLabel={t("hdr.search")}
            >
              <View style={styles.searchIconWrap} pointerEvents="none">
                <SearchIcon />
              </View>
              <Text style={styles.searchPlaceholder}>{t("home.search_placeholder")}</Text>
              <Pressable
                style={styles.cameraBtn}
                onPress={startImageSearch}
                accessibilityLabel={t("hdr.search_img")}
                hitSlop={8}
              >
                <Image
                  source={cameraImg}
                  style={styles.cameraImg}
                  contentFit="contain"
                />
              </Pressable>
            </Pressable>
          </View>

          {/* Row 3 - offers banner: retracts on scroll down */}
          <AnimatedView style={[styles.row3, row3Style]}>
            <View style={styles.rowInner}>
              <Pressable
                onPress={() => router.push(`/campaign/${promo?.key ?? "default"}`)}
                accessibilityLabel={t("hdr.bf")}
              >
                <Image
                  source={
                    promo?.image
                      ? { uri: mediaAsset(promo.image, "card") }
                      : designerImg
                  }
                  style={styles.bannerImg}
                  contentFit="contain"
                />
              </Pressable>
              <Pressable
                style={styles.offersPill}
                onPress={() => router.push(`/campaign/${promo?.key ?? "default"}`)}
              >
                <Text style={styles.offersText}>{t("header.see_offers")}</Text>
              </Pressable>
            </View>
          </AnimatedView>
        </View>
      </View>

      {/* city picker: manual list + GPS detect. Manual always wins. */}
      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable style={styles.pickerScrim} onPress={() => setPickerOpen(false)} />
        <View style={styles.pickerSheet}>
          <View style={styles.pickerHandle} />
          <Text style={styles.pickerTitle}>{t("header.your_location")}</Text>
          <Pressable
            style={styles.pickerGps}
            onPress={async () => {
              await detectCityFromGps(true);
              setPickerOpen(false);
            }}
          >
            <MapPinIcon size={18} />
            <Text style={styles.pickerGpsText}>
              {loc.permissionDenied
                ? t("header.location_denied")
                : t("header.detect_location")}
            </Text>
          </Pressable>
          <ScrollView style={styles.pickerList} bounces={false}>
            {KNOWN_CITIES.map(city => {
              const active = loc.city === city;
              return (
                <Pressable
                  key={city}
                  style={[styles.pickerRow, active && styles.pickerRowActive]}
                  onPress={async () => {
                    await setManualCity(city);
                    setPickerOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.pickerRowText,
                      active && styles.pickerRowTextActive,
                    ]}
                  >
                    {city}
                  </Text>
                  {active ? <Text style={styles.pickerCheck}>✓</Text> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  pickerScrim: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  pickerSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 10,
    paddingHorizontal: 20,
    maxHeight: "70%",
  },
  pickerHandle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E5E5EA",
    marginBottom: 14,
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#090909",
    marginBottom: 14,
  },
  pickerGps: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#2563EB",
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  pickerGpsText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600", flex: 1 },
  pickerList: { flexGrow: 0 },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5E5EA",
  },
  pickerRowActive: {},
  pickerRowText: { flex: 1, fontSize: 16, color: "#090909" },
  pickerRowTextActive: { color: "#2563EB", fontWeight: "700" },
  pickerCheck: { color: "#2563EB", fontSize: 16, fontWeight: "700" },

  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 50,
    elevation: 10,
  },
  shell: {
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
  },
  blackOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  container: {
    paddingHorizontal: 5,
    paddingBottom: 8,
  },
  row1: {
    overflow: "hidden",
  },
  row3: {
    overflow: "hidden",
  },
  rowInner: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
  },
  row1Inner: {
    height: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
  },
  locationBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  locationText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  bellWrap: {
    position: "relative",
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#E83B55",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFFFFF",
    lineHeight: 12,
  },
  searchRow: {
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  searchBox: {
    height: 48,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    paddingLeft: 48,
    paddingRight: 56,
    justifyContent: "center",
  },
  searchIconWrap: {
    position: "absolute",
    left: 16,
    top: 13,
  },
  searchPlaceholder: {
    fontSize: 16,
    fontWeight: "700",
    color: "#9ab8f2",
  },
  cameraBtn: {
    position: "absolute",
    right: 8,
    top: 6,
    height: 36,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraImg: {
    height: 24,
    width: 31,
  },
  bannerImg: {
    height: 44,
    width: 136,
  },
  offersPill: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
    flexShrink: 0,
  },
  offersText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#2563EB",
  },
});

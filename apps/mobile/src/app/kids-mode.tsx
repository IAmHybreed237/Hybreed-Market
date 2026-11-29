import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Image,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  createAnimatedComponent,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import { CssGradient } from "../components/CssGradient";
import { StackTabBar } from "../components/WebTabBar";

const SheetPanel = createAnimatedComponent(View as any);

const KIDS_MODE_KEY = "hb_kids_mode";
// in-memory only — resets when the app is fully closed, so the intro
// shows at most once per app session, and only while Kids Mode is off
let introShownThisSession = false;

const BackIcon = () => (
  <Svg width={30} height={30} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="15 18 9 12 15 6"
      stroke="#2563EB"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const InfoIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={9} stroke="#2563EB" strokeWidth={1.8} />
    <Path
      d="M9.6 9.2a2.5 2.5 0 0 1 4.9.7c0 1.6-2.4 2-2.4 3.4"
      stroke="#2563EB"
      strokeWidth={1.8}
      strokeLinecap="round"
    />
    <Path
      d="M12 16.6h.01"
      stroke="#2563EB"
      strokeWidth={2.4}
      strokeLinecap="round"
    />
  </Svg>
);

const TeddyIcon = ({ size = 44 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle
      cx={6.8}
      cy={6.2}
      r={2.6}
      stroke="#2563EB"
      strokeWidth={1.6}
    />
    <Circle
      cx={17.2}
      cy={6.2}
      r={2.6}
      stroke="#2563EB"
      strokeWidth={1.6}
    />
    <Circle cx={12} cy={13} r={7.5} stroke="#2563EB" strokeWidth={1.6} />
    <Path
      d="M9.3 12h.01M14.7 12h.01"
      stroke="#2563EB"
      strokeWidth={2.2}
      strokeLinecap="round"
    />
    <Path
      d="M12 14h.01"
      stroke="#2563EB"
      strokeWidth={2.2}
      strokeLinecap="round"
    />
    <Path
      d="M9 15.2a4.2 4.2 0 0 0 6 0"
      stroke="#2563EB"
      strokeWidth={1.6}
      strokeLinecap="round"
    />
  </Svg>
);

const FAQS: { q: string; a: string }[] = [
  {
    q: "What is Kids Mode?",
    a: "Kids Mode hides all adult-rated products, categories and sellers so children can browse Hybreed safely.",
  },
  {
    q: "What exactly gets hidden?",
    a: "Adult content is removed from the home feed, search results, categories, recommendations and similar items.",
  },
  {
    q: "Does it affect my account?",
    a: "No. Your cart, favorites, orders and wallet stay exactly the same — only what is visible changes.",
  },
  {
    q: "Can a child turn it off?",
    a: "Kids Mode can only be toggled from the profile menu, which you control. For extra safety, keep your device PIN-protected.",
  },
  {
    q: "Does it work on all devices?",
    a: "The setting is saved on this device. Turn it on separately on each device your child uses.",
  },
];

const FeatureImg = ({ source }: { source: any }) => (
  <Image source={source} style={styles.featImg} resizeMode="contain" />
);

const FEATURES: {
  title: string;
  sub: string;
  icon: () => React.ReactElement;
}[] = [
  {
    title: "Only parents can switch to Kids Mode",
    sub: "Your child won't be able to switch back without you either",
    icon: () => (
      <FeatureImg source={require("../../assets/img/kids/blue_user_info.png")} />
    ),
  },
  {
    title: "A separate account won't be needed",
    sub: "All you need to do is turn on Kids Mode in your account on any device",
    icon: () => (
      <FeatureImg source={require("../../assets/img/kids/blue_phone_check.png")} />
    ),
  },
  {
    title: "Only safe categories",
    sub: "Items for kids only: clothing, toys, stationery and more",
    icon: () => (
      <FeatureImg source={require("../../assets/img/kids/blue_shield_bag.png")} />
    ),
  },
];

const IntroSheet = ({ onClose }: { onClose: () => void }) => {
  const { height } = useWindowDimensions();
  const y = useSharedValue(height);
  const dragY = useSharedValue(0);
  useEffect(() => {
    y.value = withTiming(0, {
      duration: 320,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
    });
  }, [y]);

  // slide all the way back down before unmounting — same motion as entry
  const close = useCallback(() => {
    dragY.value = 0;
    y.value = withTiming(
      height,
      { duration: 280, easing: Easing.bezier(0.32, 0.72, 0, 1) },
      finished => {
        if (finished) runOnJS(onClose)();
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height, onClose]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) =>
          g.dy > 6 && g.dy > Math.abs(g.dx),
        onPanResponderMove: (_e, g) => {
          dragY.value = Math.max(0, g.dy);
        },
        onPanResponderRelease: (_e, g) => {
          if (g.dy > 90 || g.vy > 0.5) {
            dragY.value = withTiming(height, { duration: 200 }, finished => {
              if (finished) runOnJS(onClose)();
            });
          } else {
            dragY.value = withTiming(0, { duration: 180 });
          }
        },
        onPanResponderTerminate: () => {
          dragY.value = withTiming(0, { duration: 150 });
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [height, onClose],
  );

  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value + dragY.value }],
  }));

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={styles.introScrim} onPress={close} />
      <SheetPanel style={[styles.introSheet, anim]} {...panResponder.panHandlers}>
        <View style={styles.introHero}>
          <CssGradient
            angle={97.26}
            stops={[
              { offset: 0, color: "#4f2bd8" },
              { offset: 0.4, color: "#6d28d9" },
              { offset: 0.75, color: "#8b33ef" },
              { offset: 1, color: "#a855f7" },
            ]}
          />
          <Pressable style={styles.introClose} onPress={close} hitSlop={8}>
            <Svg width={20} height={20} viewBox="0 0 24 24" stroke="#FFFFFF">
              <Path
                d="M6 6l12 12M18 6L6 18"
                fill="none"
                strokeWidth={2.2}
                strokeLinecap="round"
              />
            </Svg>
          </Pressable>
          <View style={styles.introHeroInner}>
            <Text style={styles.introHeroTitle}>Kids Mode</Text>
            <Text style={styles.introHeroSub}>
              A safer way for your child to explore Hybreed
            </Text>
            <Image
              source={require("../../assets/img/kids-mode-hero.png")}
              style={styles.introHeroImg}
              resizeMode="contain"
            />
          </View>
        </View>

        <View style={styles.introBody}>
          {FEATURES.map(f => (
            <View key={f.title} style={styles.featRow}>
              {f.icon()}              <View style={styles.featTextWrap}>
                <Text style={styles.featTitle}>{f.title}</Text>
                <Text style={styles.featSub}>{f.sub}</Text>
              </View>
            </View>
          ))}
        </View>

        <Pressable style={styles.introBtn} onPress={close}>
          <Text style={styles.introBtnText}>Got it</Text>
        </Pressable>
      </SheetPanel>
    </View>
  );
};

export default function KidsModeScreen() {
  const insets = useSafeAreaInsets();
  const [enabled, setEnabled] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KIDS_MODE_KEY)
      .then(v => {
        const on = v === "1";
        setEnabled(on);
        setLoaded(true);
        // auto-open once per app session, only while the mode is off —
        // if it's on the user already understands it
        if (!on && !introShownThisSession) {
          introShownThisSession = true;
          setIntroOpen(true);
        }
      })
      .catch(() => setLoaded(true));
  }, []);

  const closeIntro = () => {
    setIntroOpen(false);
  };

  const toggle = (v: boolean) => {
    setEnabled(v);
    AsyncStorage.setItem(KIDS_MODE_KEY, v ? "1" : "0").catch(() => {});
  };

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerRow}>
          <Pressable
            style={styles.headerBtn}
            onPress={() =>
              router.canGoBack() ? router.back() : router.push("/(tabs)/profile" as never)
            }
            hitSlop={6}
          >
            <BackIcon />
          </Pressable>
          <View style={styles.headerTitleAbs} pointerEvents="none">
            <Text style={styles.title}>Kids Mode</Text>
          </View>
          <View style={styles.headerRight}>
            <Pressable
              style={styles.headerBtn}
              onPress={() => setIntroOpen(true)}
              hitSlop={6}
            >
              <InfoIcon />
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.toggleCard}>
          <TeddyIcon />
          <View style={styles.toggleBody}>
            <Text style={styles.toggleTitle}>Kids Mode</Text>
            <Text style={styles.toggleSub}>Removes all adult content</Text>
          </View>
          <Switch
            value={enabled}
            onValueChange={toggle}
            disabled={!loaded}
            trackColor={{ false: "#D7D7DE", true: "#2563EB" }}
            thumbColor="#FFFFFF"
          />
        </View>

        <Text style={styles.faqHeading}>FAQ</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.faqRow}
        >
          {FAQS.map(f => (
            <View key={f.q} style={styles.faqCard}>
              <Text style={styles.faqQ}>{f.q}</Text>
              <Text style={styles.faqA}>{f.a}</Text>
            </View>
          ))}
        </ScrollView>
      </ScrollView>

      <StackTabBar active="profile" />
      {introOpen && <IntroSheet onClose={closeIntro} />}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F5F5F7" },
  header: {
    paddingHorizontal: 12,
    paddingBottom: 14,
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitleAbs: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  headerRight: { flexDirection: "row", alignItems: "center" },
  title: { fontSize: 20, fontWeight: "500", color: "#1F1F23" },
  scroll: { flex: 1, backgroundColor: "#F5F5F7" },
  content: { flexGrow: 1, paddingTop: 8, backgroundColor: "#F5F5F7" },
  toggleCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    marginHorizontal: 12,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 18,
    gap: 12,
  },
  toggleBody: { flex: 1 },
  toggleTitle: { fontSize: 17, fontWeight: "600", color: "#1F1F23" },
  toggleSub: { fontSize: 14, color: "#8A8A96", marginTop: 2 },
  faqHeading: {
    fontSize: 17,
    fontWeight: "600",
    color: "#1F1F23",
    marginTop: 18,
    marginBottom: 10,
    marginHorizontal: 12,
  },
  faqRow: { paddingHorizontal: 12, gap: 10, paddingBottom: 20 },
  faqCard: {
    width: 240,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
  },
  faqQ: { fontSize: 15, fontWeight: "600", color: "#1F1F23", marginBottom: 8 },
  faqA: { fontSize: 14, lineHeight: 20, color: "#6B6B76" },
  introScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  introSheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: "hidden",
  },
  introHero: {
    height: 300,
    justifyContent: "flex-end",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
  },
  introClose: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(0,0,0,0.22)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  introHeroInner: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 22,
  },
  introHeroImg: {
    width: 220,
    height: 220,
    marginTop: 6,
  },
  introHeroTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  introHeroSub: {
    fontSize: 14,
    color: "rgba(255,255,255,0.85)",
    marginTop: 4,
    textAlign: "center",
  },
  introBody: {
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 18,
  },
  featRow: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  featImg: {
    width: 52,
    height: 52,
  },
  featTextWrap: { flex: 1 },
  featTitle: { fontSize: 15.5, fontWeight: "600", color: "#1F1F23" },
  featSub: { fontSize: 13.5, lineHeight: 19, color: "#6B6B76", marginTop: 3 },
  introBtn: {
    marginHorizontal: 20,
    marginTop: 22,
    marginBottom: 26,
    backgroundColor: "#2563EB",
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: "center",
  },
  introBtnText: { color: "#FFFFFF", fontSize: 18, fontWeight: "600" },
});

import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Polyline, Rect } from "react-native-svg";
import {
  createAnimatedComponent,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { CssGradient } from "../components/CssGradient";
import { SkeletonBox } from "../components/Skeleton";
import { ICONS as TAB_ICONS } from "../components/WebTabBar";
import { useCart } from "../lib/cart";
import { gt, languageTag, useT, type TranslationKey } from "../lib/i18n";
import {
  claimDailyXp,
  claimLoyaltyTask,
  getCustomer,
  getCustomerOrderStats,
  type Customer,
  type LoyaltyState,
} from "../lib/data";

const STREAK_DAYS = [5, 8, 10, 15, 20, 25, 50];
const LEVELS = [
  { n: 1, name: "myhb.level1" as TranslationKey, xp: 300 },
  { n: 2, name: "myhb.level2" as TranslationKey, xp: 1500 },
  { n: 3, name: "myhb.level3" as TranslationKey, xp: 5000 },
];
const SPEND_MAX = 5000;

const TASK_CATS = ["all", "earn", "discovery", "partners", "trust"] as const;
type TaskCatId = (typeof TASK_CATS)[number];
const CAT_KEY: Record<TaskCatId, TranslationKey> = {
  all: "myhb.cat.all",
  earn: "myhb.cat.earn",
  discovery: "myhb.cat.discovery",
  partners: "myhb.cat.partners",
  trust: "myhb.cat.trust",
};

type Task = {
  id: number;
  cat: TaskCatId;
  title: TranslationKey;
  sub: TranslationKey;
  xp: number;
  href?: string;
  share?: boolean;
};

const TASKS: Task[] = [
  { id: 1, cat: "earn", title: "myhb.task1.title", sub: "myhb.task1.sub", xp: 50, share: true },
  { id: 2, cat: "earn", title: "myhb.task2.title", sub: "myhb.task2.sub", xp: 40, href: "/categories" },
  { id: 3, cat: "trust", title: "myhb.task3.title", sub: "myhb.task3.sub", xp: 25, href: "/user/orders" },
  { id: 4, cat: "partners", title: "myhb.task4.title", sub: "myhb.task4.sub", xp: 25, href: "/categories/gifts" },
  { id: 5, cat: "discovery", title: "myhb.task5.title", sub: "myhb.task5.sub", xp: 15, share: true },
  { id: 6, cat: "earn", title: "myhb.task6.title", sub: "myhb.task6.sub", xp: 15, href: "/user/wallet" },
  { id: 7, cat: "discovery", title: "myhb.task7.title", sub: "myhb.task7.sub", xp: 10, href: "/categories" },
  { id: 8, cat: "earn", title: "myhb.task8.title", sub: "myhb.task8.sub", xp: 30, href: "/sell" },
  { id: 9, cat: "trust", title: "myhb.task9.title", sub: "myhb.task9.sub", xp: 20, href: "/user/account" },
  { id: 10, cat: "discovery", title: "myhb.task10.title", sub: "myhb.task10.sub", xp: 10, href: "/user/favorites" },
  { id: 11, cat: "trust", title: "myhb.task11.title", sub: "myhb.task11.sub", xp: 20, href: "/user/account" },
];

const TAB_ITEMS = [
  { name: "index", route: "/(tabs)" },
  { name: "catalog", route: "/(tabs)/catalog" },
  { name: "wallet", route: "/(tabs)/wallet" },
  { name: "cart", route: "/(tabs)/cart" },
  { name: "profile", route: "/(tabs)/profile" },
] as const;

const TASK_ROUTES: Record<string, string> = {
  "/categories": "/(tabs)/catalog",
  "/categories/gifts": "/(tabs)/catalog",
  "/user/orders": "/(tabs)/profile",
  "/user/wallet": "/(tabs)/wallet",
  "/sell": "/(tabs)/profile",
  "/user/account": "/(tabs)/profile",
  "/user/favorites": "/(tabs)/profile",
};

const BackIcon = () => (
  <Svg width={28} height={28} viewBox="0 0 24 24" stroke="#2563EB">
    <Polyline
      points="15 18 9 12 15 6"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const Chevron = ({ size = 14, color = "#8A8A96" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color}>
    <Polyline
      points="9 18 15 12 9 6"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const MonitorIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" stroke="#2563EB">
    <Rect
      x={2}
      y={3}
      width={20}
      height={14}
      rx={2}
      fill="none"
      strokeWidth={1.75}
    />
    <Path
      d="M8 21h8M12 17v4"
      fill="none"
      strokeWidth={1.75}
      strokeLinecap="round"
    />
  </Svg>
);

const CheckIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" stroke="#fff">
    <Polyline
      points="20 6 9 17 4 12"
      fill="none"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const SheetPanel = createAnimatedComponent(View as any);

const DayTile = ({
  day,
  xp,
  claimed,
  today,
  quarter,
}: {
  day: number;
  xp: number;
  claimed: boolean;
  today: boolean;
  quarter?: boolean;
}) => (
  <View
    style={[
      sheetStyles.dayTile,
      quarter ? sheetStyles.dayTileQuarter : sheetStyles.dayTileFlex,
      today && sheetStyles.dayTileToday,
    ]}
  >
    <Text style={sheetStyles.dayLabel}>{gt("myhb.day", { n: String(day) })}</Text>
    <View style={sheetStyles.dayBox}>
      <Text style={sheetStyles.dayXp}>{xp}</Text>
      <View style={sheetStyles.xpBadge}>
        <Text style={sheetStyles.xpBadgeText}>XP</Text>
      </View>
      {claimed && (
        <View style={sheetStyles.dayClaimed}>
          <CheckIcon />
        </View>
      )}
    </View>
  </View>
);

const DailyXpSheet = ({
  streakDone,
  claimedToday,
  onClose,
}: {
  streakDone: number;
  claimedToday: boolean;
  onClose: () => void;
}) => {
  const { height } = useWindowDimensions();
  const y = useSharedValue(height);
  useEffect(() => {
    y.value = withTiming(0, {
      duration: 280,
      easing: Easing.bezier(0.2, 0.8, 0.3, 1),
    });
  }, [y]);
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
  }));
  const todayIdx = claimedToday ? streakDone - 1 : streakDone;

  return (
    <Modal transparent animationType="none" visible onRequestClose={onClose}>
      <View style={sheetStyles.root}>
        <Pressable style={sheetStyles.backdrop} onPress={onClose} />
        <SheetPanel style={[sheetStyles.panel, anim]}>
          <Pressable style={sheetStyles.closeBtn} onPress={onClose}>
            <Svg width={18} height={18} viewBox="0 0 24 24" stroke="#8A8A96">
              <Path
                d="M6 6l12 12M18 6L6 18"
                fill="none"
                strokeWidth={2.2}
                strokeLinecap="round"
              />
            </Svg>
          </Pressable>
          <View style={sheetStyles.tiles}>
            <View style={sheetStyles.row3}>
              {STREAK_DAYS.slice(0, 3).map((d, i) => (
                <DayTile
                  key={d}
                  day={i + 1}
                  xp={d}
                  claimed={i < streakDone}
                  today={i === todayIdx}
                  quarter
                />
              ))}
            </View>
            <View style={sheetStyles.row4}>
              {STREAK_DAYS.slice(3).map((d, i) => (
                <DayTile
                  key={d}
                  day={i + 4}
                  xp={d}
                  claimed={i + 3 < streakDone}
                  today={i + 3 === todayIdx}
                />
              ))}
            </View>
          </View>
          <View style={sheetStyles.copy}>
            <Text style={sheetStyles.copyTitle}>{gt("myhb.daily_title")}</Text>
            <Text style={sheetStyles.copySub}>
              {gt("myhb.daily_sub")}
            </Text>
          </View>
          <Pressable style={sheetStyles.cta} onPress={onClose}>
            <Text style={sheetStyles.ctaText}>{gt("myhb.daily_cta")}</Text>
          </Pressable>
        </SheetPanel>
      </View>
    </Modal>
  );
};

export default function MyHybreedScreen() {
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const [loy, setLoy] = useState<LoyaltyState | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [spend, setSpend] = useState(0);
  const [orderCount, setOrderCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState<TaskCatId>("all");
  const [dailyOpen, setDailyOpen] = useState(false);
  const { itemCount } = useCart();

  useEffect(() => {
    (async () => {
      const [c, stats] = await Promise.all([
        getCustomer(),
        getCustomerOrderStats(),
      ]);
      setCustomer(c);
      setSpend(stats.spend);
      setOrderCount(stats.count);
      const state = await claimDailyXp();
      setLoy(state);
      setLoading(false);
    })();
  }, []);

  const xp = loy?.xp ?? 0;
  const points = loy?.points ?? xp;
  const streakDone = loy?.streakDone ?? 0;
  const claimedToday = loy?.claimedToday ?? false;
  const claimedTasks = loy?.claimedTasks ?? [];

  const level = useMemo(() => {
    let li = LEVELS.findIndex((l) => xp < l.xp);
    if (li < 0) li = LEVELS.length - 1;
    const prevXp = li > 0 ? LEVELS[li - 1].xp : 0;
    return {
      ...LEVELS[li],
      xpCur: xp - prevXp,
      xpMax: LEVELS[li].xp - prevXp,
    };
  }, [xp]);

  const spendPct = Math.min(100, (spend / SPEND_MAX) * 100);
  const xpPct = level.xpMax > 0 ? (level.xpCur / level.xpMax) * 100 : 0;

  const hasAddress = !!customer?.addresses?.length;
  const hasPhone = !!customer?.phone;
  const hasOrders = orderCount > 0;

  const taskDone = (t: Task) =>
    claimedTasks.includes(t.id) ||
    (t.id === 2 && hasOrders) ||
    (t.id === 9 && hasPhone) ||
    (t.id === 11 && hasAddress);

  const onTask = async (t: Task) => {
    if (taskDone(t)) return;
    if (t.id !== 11) {
      const state = await claimLoyaltyTask(t.id);
      if (state) setLoy(state);
    }
    if (t.share) {
      Share.share({ message: gt("myhb.share_msg") }).catch(() => {});
      return;
    }
    if (t.href) {
      const route = TASK_ROUTES[t.href];
      if (route) router.push(route as any);
    }
  };

  const tasks = TASKS.filter((t) => cat === "all" || t.cat === cat);

  return (
    <View style={styles.safe}>
      {/* sticky header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <BackIcon />
        </Pressable>
        <View style={styles.brandRow}>
          <Text style={styles.brandMy}>my</Text>
          <Image
            source={require("../../assets/img/profile/brand-mark.png")}
            style={styles.brandMark}
          />
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 110 }}
        showsVerticalScrollIndicator={false}
      >
        {/* hero */}
        <View style={styles.hero}>
          <CssGradient
            angle={180}
            stops={[
              { offset: 0, color: "#BFDBFE" },
              { offset: 0.55, color: "#DBEAFE" },
              { offset: 1, color: "#EFF6FF" },
            ]}
          />
          <View style={styles.levelText}>
            {loading ? (
              <>
                <SkeletonBox style={{ width: 110, height: 13 }} />
                <SkeletonBox
                  style={{ width: 170, height: 26, marginTop: 6 }}
                />
              </>
            ) : (
              <>
                <Text style={styles.levelSub}>
                  {t("myhb.level_prefix", { n: String(level.n) })}
                </Text>
                <Text
                  style={[
                    styles.levelName,
                    screenW < 360 ? { fontSize: 26 } : null,
                  ]}
                  numberOfLines={1}
                >
                  {t(level.name)}
                </Text>
              </>
            )}
          </View>
          <View style={styles.heroBody}>
            <View
              style={[
                styles.heroImgBox,
                screenW >= 420 ? styles.heroImgBoxLg : null,
              ]}
            >
              <Image
                source={
                  level.n === 1
                    ? require("../../assets/img/profile/myhb-hero-l1.png")
                    : level.n === 2
                      ? require("../../assets/img/profile/myhb-hero-l2.png")
                      : require("../../assets/img/profile/myhb-hero.png")
                }
                style={[
                  styles.heroImg,
                  screenW >= 420 ? styles.heroImgLg : null,
                  {
                    width:
                      (screenW >= 420 ? 125 : 100) *
                      1.5 *
                      (level.n === 1 ? 1 : 417 / 348),
                  },
                ]}
                resizeMode="contain"
              />
            </View>
            <View
              style={[
                styles.heroRight,
                screenW >= 420 ? { width: 170 } : { width: 160 },
              ]}
            >
              <Pressable
                style={styles.benefitsCard}
                onPress={() => router.push("/(tabs)/wallet")}
              >
                <View style={styles.benefitsTop}>
                  <Text style={styles.benefitsLabel}>{t("myhb.benefits")}</Text>
                  <Chevron />
                </View>
                <View style={styles.pointsRow}>
                  {loading ? (
                    <SkeletonBox style={{ width: 64, height: 24 }} />
                  ) : (
                    <Text style={styles.pointsValue}>
                      {points.toLocaleString(languageTag())}
                    </Text>
                  )}
                  <View style={styles.pillsRow}>
                    <Image
                      source={require("../../assets/img/profile/pill-1.png")}
                      style={styles.pillImg1}
                      resizeMode="contain"
                    />
                    <Image
                      source={require("../../assets/img/profile/pill-2.png")}
                      style={[styles.pillImg2, styles.pillImgOverlap]}
                      resizeMode="contain"
                    />
                  </View>
                </View>
              </Pressable>
              <View style={styles.bars}>
                <View style={styles.spendTrack}>
                  {loading ? (
                    <SkeletonBox
                      style={StyleSheet.absoluteFill as object}
                      color="rgba(255,255,255,0.45)"
                    />
                  ) : (
                    <>
                      <View style={[styles.spendFill, { width: `${spendPct}%` }]} />
                      <Text style={styles.barLabel}>
                        {Math.round(spend).toLocaleString(languageTag())} /{" "}
                        {SPEND_MAX.toLocaleString(languageTag())} XAF
                      </Text>
                    </>
                  )}
                </View>
                <View style={styles.xpTrack}>
                  {loading ? (
                    <SkeletonBox
                      style={StyleSheet.absoluteFill as object}
                      color="rgba(255,255,255,0.45)"
                    />
                  ) : (
                    <>
                      <View style={[styles.xpFill, { width: `${xpPct}%` }]} />
                      <Text style={[styles.barLabel, styles.barLabelXp]}>
                        {level.xpCur} / {level.xpMax} XP
                      </Text>
                    </>
                  )}
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* feature tiles */}
        <View style={styles.tilesRow}>
          <Pressable
            style={[styles.featTile, styles.featTileWow]}
            onPress={() => router.push("/(tabs)/catalog")}
          >
            <View style={[styles.featTop, { gap: 6 }]}>
              <View style={styles.wowBadge}>
                <Text style={styles.badgeText}>Wow</Text>
              </View>
              <Text
                style={[styles.featTitle, { fontSize: 14 }]}
                numberOfLines={1}
              >
                Hybreed Wow
              </Text>
            </View>
            <View style={styles.featBottom}>
              <View style={styles.dotsRow}>
                {["#2563EB", "#3B82F6", "#93C5FD"].map((c, i) => (
                  <View key={i} style={[styles.dot, { backgroundColor: c }]} />
                ))}
              </View>
              <Chevron />
            </View>
          </Pressable>
          <Pressable
            style={[styles.featTile, styles.featTileXp]}
            onPress={() => setDailyOpen(true)}
          >
            <View style={styles.featTop}>
              <View style={styles.xpBadgeOrange}>
                <Text style={styles.badgeText}>XP</Text>
              </View>
              <Text style={styles.featTitle}>{t("myhb.daily_xp")}</Text>
              <View style={styles.featSpacer} />
              <Chevron />
            </View>
            <View style={styles.streakRow}>
              {STREAK_DAYS.map((d, i) => {
                const todayIdx = claimedToday ? streakDone - 1 : streakDone;
                return (
                  <View
                    key={d}
                    style={[
                      styles.streakDot,
                      i < streakDone && styles.streakDotDone,
                      i === todayIdx && styles.streakDotToday,
                    ]}
                  >
                    <Text
                      style={[
                        styles.streakDotText,
                        i < streakDone && styles.streakDotTextDone,
                      ]}
                    >
                      {d}
                    </Text>
                  </View>
                );
              })}
            </View>
          </Pressable>
        </View>

        {/* tasks */}
        <View style={[styles.tasksCard, { paddingBottom: insets.bottom + 24 }]}>
          <Text style={styles.tasksTitle}>{t("myhb.tasks")}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {TASK_CATS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setCat(c)}
                style={[
                  styles.chip,
                  cat === c && styles.chipActive,
                ]}
              >
                <Text
                  style={[styles.chipText, cat === c && styles.chipTextActive]}
                >
                  {t(CAT_KEY[c])}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.taskList}>
            {tasks.map((t2) => {
              const done = taskDone(t2);
              return (
                <Pressable
                  key={t2.id}
                  onPress={() => onTask(t2)}
                  style={[styles.taskCard, done && { opacity: 0.6 }]}
                >
                  <View style={styles.taskIcon}>
                    <MonitorIcon />
                  </View>
                  <View style={styles.taskBody}>
                    <Text style={styles.taskTitle} numberOfLines={2}>
                      {t(t2.title)}
                    </Text>
                    <Text style={styles.taskSub} numberOfLines={1}>
                      {t(t2.sub)}
                    </Text>
                    <Text style={styles.taskMeta}>
                      {done ? t("myhb.completed") : t(CAT_KEY[t2.cat])}
                    </Text>
                  </View>
                  {done ? (
                    <View style={styles.taskDoneBadge}>
                      <CheckIcon />
                    </View>
                  ) : (
                    <View style={styles.taskXpPill}>
                      <Text style={styles.taskXpValue}>+{t2.xp}</Text>
                      <View style={styles.taskXpBadge}>
                        <Text style={styles.taskXpBadgeText}>XP</Text>
                      </View>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* bottom nav - same look as WebTabBar, Profile active */}
      <View style={[styles.tabNav, { paddingBottom: insets.bottom }]}>
        <View style={styles.tabRow}>
          {TAB_ITEMS.map(item => {
            const focused = item.name === "profile";
            const color = focused ? "#2563EB" : "#6B7280";
            const Icon = TAB_ICONS[item.name] ?? TAB_ICONS.profile;
            const badge =
              item.name === "cart"
                ? itemCount
                : item.name === "profile"
                  ? 1
                  : 0;
            return (
              <Pressable
                key={item.name}
                onPress={() => router.push(item.route)}
                style={({ pressed }) => [
                  styles.tabItem,
                  pressed && { opacity: 0.8, transform: [{ scale: 0.92 }] },
                ]}
                accessibilityRole="button"
                accessibilityLabel={item.name}
              >
                <View style={styles.tabIconWrap}>
                  <Icon color={color} active={focused} />
                  {badge > 0 ? (
                    <View style={styles.tabBadge}>
                      <Text style={styles.tabBadgeText}>
                        {badge > 9 ? "9+" : badge}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {dailyOpen && (
        <DailyXpSheet
          streakDone={streakDone}
          claimedToday={claimedToday}
          onClose={() => setDailyOpen(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#BFDBFE" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    backgroundColor: "#BFDBFE",
  },
  backBtn: {
    width: 44,
    height: 44,
    marginLeft: -8,
    justifyContent: "center",
    alignItems: "center",
  },
  brandRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  brandMy: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F1F23",
  },
  brandMark: { height: 24, width: 40.2, resizeMode: "contain" },
  headerSpacer: { width: 44 },
  scroll: { flex: 1 },

  hero: {
    borderBottomLeftRadius: 44,
    borderBottomRightRadius: 44,
    overflow: "hidden",
  },
  levelText: { alignItems: "center", marginTop: 12 },
  levelSub: { fontSize: 15, color: "#8A8A96" },
  levelName: {
    fontSize: 30,
    fontWeight: "600",
    color: "#1F1F23",
    marginTop: 2,
  },
  heroBody: {
    marginTop: 16,
    paddingHorizontal: 14,
    paddingBottom: 20,
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  heroImgBox: {
    width: 150,
    height: 100,
    marginLeft: -8,
    alignSelf: "center",
  },
  heroImgBoxLg: { width: 165, height: 125 },
  heroImg: {
    position: "absolute",
    left: 4,
    top: -25,
    height: 150,
  },
  heroImgLg: { top: -31.25, height: 187.5 },
  heroRight: { marginLeft: "auto" },
  benefitsCard: {
    backgroundColor: "rgba(255,255,255,0.7)",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  benefitsTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  benefitsLabel: { fontSize: 15, color: "#8A8A96" },
  pointsRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  pointsValue: { fontSize: 20, fontWeight: "500", color: "#1F1F23" },
  pillsRow: { flexDirection: "row" },
  pillImg1: { height: 22, width: 45.4 },
  pillImg2: { height: 22, width: 35.3 },
  pillImgOverlap: { marginLeft: -8 },
  bars: { gap: 3, marginTop: 8 },
  spendTrack: {
    height: 22,
    borderRadius: 11,
    backgroundColor: "#BFDBFE",
    justifyContent: "center",
    overflow: "hidden",
  },
  spendFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 11,
    backgroundColor: "#3B82F6",
  },
  xpTrack: {
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FDBA74",
    justifyContent: "center",
    overflow: "hidden",
  },
  xpFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 11,
    backgroundColor: "#F97316",
  },
  barLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: "#fff",
    textAlign: "center",
    textShadowColor: "rgba(37,99,235,0.5)",
    textShadowRadius: 2,
  },
  barLabelXp: {
    textShadowColor: "rgba(249,115,22,0.5)",
  },

  tilesRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 10,
  },
  featTile: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 24,
    height: 67,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: "space-between",
  },
  featTileWow: { flex: 0.82 },
  featTileXp: { flex: 1 },
  featTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  featBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  featTitle: { fontSize: 15, fontWeight: "500", color: "#1F1F23", flexShrink: 1 },
  featSpacer: { flex: 1 },
  wowBadge: {
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 11,
    backgroundColor: "#2563EB",
    justifyContent: "center",
  },
  xpBadgeOrange: {
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 11,
    backgroundColor: "#F97316",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  dotsRow: { flexDirection: "row" },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#fff",
    marginLeft: -6,
  },
  streakRow: { flexDirection: "row", gap: 3 },
  streakDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#F0F0F3",
    alignItems: "center",
    justifyContent: "center",
  },
  streakDotDone: { backgroundColor: "#F97316" },
  streakDotToday: { borderWidth: 2, borderColor: "#F97316" },
  streakDotText: { fontSize: 9, fontWeight: "600", color: "#8A8A96" },
  streakDotTextDone: { color: "#fff" },

  tasksCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    marginTop: 8,
    paddingTop: 20,
    paddingHorizontal: 10,
  },
  tasksTitle: {
    fontSize: 26,
    fontWeight: "600",
    color: "#1F1F23",
    paddingLeft: 6,
  },
  chips: { gap: 5, paddingHorizontal: 6, paddingVertical: 16 },
  chip: {
    height: 31,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: "#F0F0F3",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  chipActive: { backgroundColor: "#DBEAFE", borderColor: "#2563EB" },
  chipText: { fontSize: 16, fontWeight: "500", color: "#1F1F23" },
  chipTextActive: { color: "#2563EB" },
  taskList: { gap: 5, paddingHorizontal: 6 },
  taskCard: {
    minHeight: 105,
    borderRadius: 28,
    backgroundColor: "#F7F7FA",
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    gap: 12,
  },
  taskIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  taskBody: { flex: 1, minWidth: 0 },
  taskTitle: {
    fontSize: 20,
    fontWeight: "300",
    color: "#1F1F23",
    lineHeight: 24,
  },
  taskSub: { fontSize: 16, color: "#1F1F23", opacity: 0.85, marginTop: 2 },
  taskMeta: { fontSize: 15, fontWeight: "500", color: "#8A8A96", marginTop: 6 },
  taskDoneBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#16A34A",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  taskXpPill: {
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(0,0,0,0.05)",
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 12,
    paddingRight: 6,
    gap: 4,
    alignSelf: "flex-start",
  },
  taskXpValue: { fontSize: 20, fontWeight: "300", color: "#1F1F23" },
  taskXpBadge: {
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 11,
    backgroundColor: "#F97316",
    justifyContent: "center",
  },
  taskXpBadgeText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  tabNav: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.08)",
  },
  tabRow: {
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-around",
    height: 56,
  },
  tabItem: {
    flex: 1,
    minWidth: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  tabIconWrap: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  tabBadge: {
    position: "absolute",
    top: 4,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#EF4444",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  tabBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
    lineHeight: 14,
  },
});

const sheetStyles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  panel: {
    backgroundColor: "#F5F5F7",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: 20,
    overflow: "hidden",
  },
  closeBtn: {
    position: "absolute",
    top: 16,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.06)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  tiles: { paddingHorizontal: 16, paddingTop: 48, gap: 10 },
  row3: { flexDirection: "row", gap: 10, justifyContent: "center" },
  row4: { flexDirection: "row", gap: 10 },
  copy: { paddingHorizontal: 20, marginTop: 24 },
  copyTitle: { fontSize: 26, lineHeight: 30, fontWeight: "700", color: "#1F1F23" },
  copySub: {
    fontSize: 16,
    lineHeight: 21,
    color: "#8A8A96",
    marginTop: 8,
  },
  cta: {
    marginHorizontal: 20,
    marginTop: 24,
    height: 54,
    borderRadius: 18,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { color: "#fff", fontSize: 17, fontWeight: "600" },

  dayTile: {
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  dayTileFlex: { flex: 1 },
  dayTileQuarter: { width: "31%" },
  dayTileToday: { borderWidth: 2, borderColor: "#F97316" },
  dayLabel: { fontSize: 14, fontWeight: "600", color: "#8A8A96" },
  dayBox: {
    marginTop: 8,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#FDBA74",
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  dayXp: { fontSize: 22, fontWeight: "700", color: "#1F1F23" },
  xpBadge: {
    height: 18,
    paddingHorizontal: 6,
    borderRadius: 9,
    backgroundColor: "#F97316",
    justifyContent: "center",
    marginTop: 2,
  },
  xpBadgeText: { color: "#fff", fontSize: 11, fontWeight: "600" },
  dayClaimed: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 14,
    backgroundColor: "rgba(249,115,22,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
});

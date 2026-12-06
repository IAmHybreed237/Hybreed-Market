import { useT } from "../lib/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImageManipulator from "expo-image-manipulator";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image as RNImage,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import {
  createAnimatedComponent,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  detectImageComponents,
  type DetectedComponent,
} from "../lib/data";
import {
  compressForSearch,
  getPendingSelectUri,
  submitSearchPhoto,
} from "../lib/imageSearch";
import { theme } from "../theme";

const AnimatedView = createAnimatedComponent(View as any);

const MIN_WIN = 48;
const HANDLE = 26;

type Frame = { dx: number; dy: number; dw: number; dh: number };

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(v, lo), hi);

// contain-fit: image iw×ih inside a box w×h → displayed rect
const fitFrame = (
  box: { w: number; h: number },
  img: { w: number; h: number },
): Frame => {
  const scale = Math.min(box.w / img.w, box.h / img.h);
  const dw = img.w * scale;
  const dh = img.h * scale;
  return { dx: (box.w - dw) / 2, dy: (box.h - dh) / 2, dw, dh };
};

export default function SelectItemScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const uri = getPendingSelectUri();

  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [img, setImg] = useState<{ w: number; h: number } | null>(null);
  const [components, setComponents] = useState<DetectedComponent[]>([]);
  const [detecting, setDetecting] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Selection window + gesture start values + displayed-image frame for
  // worklets (mirrors the `frame` state so pans can clamp).
  const wx = useSharedValue(0);
  const wy = useSharedValue(0);
  const ww = useSharedValue(0);
  const wh = useSharedValue(0);
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);
  const sw = useSharedValue(0);
  const sh = useSharedValue(0);
  const frameSV = useSharedValue<Frame>({ dx: 0, dy: 0, dw: 0, dh: 0 });
  const userTouched = useSharedValue(0);

  useEffect(() => {
    if (!uri) return;
    RNImage.getSize(
      uri,
      (w, h) => setImg({ w, h }),
      () => setImg(null),
    );
  }, [uri]);

  /* eslint-disable react-hooks/immutability -- shared values are written from gesture worklets and JS handlers */
  const frame = useMemo(
    () => (box && img ? fitFrame(box, img) : null),
    [box, img],
  );

  useEffect(() => {
    if (!frame) return;
    const f = frame;
    frameSV.value = f;
    wx.value = f.dx + f.dw * 0.08;
    wy.value = f.dy + f.dh * 0.08;
    ww.value = f.dw * 0.84;
    wh.value = f.dh * 0.84;
  }, [frame, frameSV, wx, wy, ww, wh]);

  // Scan the photo for detectable items once.
  useEffect(() => {
    if (!uri) return;
    let alive = true;
    (async () => {
      try {
        const b64 = await compressForSearch(uri);
        if (!b64) throw new Error("compress failed");
        const comps = await detectImageComponents(b64);
        if (alive) setComponents(comps);
      } catch {
        if (alive) setComponents([]);
      } finally {
        if (alive) setDetecting(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [uri]);

  // Center the window on a detected component (dot or pill tap, and
  // auto-focus on the first match once detection lands).
  const focusOn = (c: DetectedComponent | null) => {
    const f = frameSV.value;
    if (!f.dw) return;
    if (!c) {
      // reset: whole image minus a margin
      wx.value = withSpring(f.dx + f.dw * 0.08);
      wy.value = withSpring(f.dy + f.dh * 0.08);
      ww.value = withSpring(f.dw * 0.84);
      wh.value = withSpring(f.dh * 0.84);
      setSelected(null);
      return;
    }
    const padX = Math.min(f.dw * 0.05, c.box.w > 0 ? (c.box.w / 100) * f.dw * 0.3 : 0);
    const padY = Math.min(f.dh * 0.05, c.box.h > 0 ? (c.box.h / 100) * f.dh * 0.3 : 0);
    const bx = f.dx + (c.box.x / 100) * f.dw - padX;
    const by = f.dy + (c.box.y / 100) * f.dh - padY;
    const bw = (c.box.w / 100) * f.dw + padX * 2;
    const bh = (c.box.h / 100) * f.dh + padY * 2;
    const nx = clamp(bx, f.dx, f.dx + f.dw - MIN_WIN);
    const ny = clamp(by, f.dy, f.dy + f.dh - MIN_WIN);
    wx.value = withSpring(nx);
    wy.value = withSpring(ny);
    ww.value = withSpring(clamp(bw, MIN_WIN, f.dx + f.dw - nx));
    wh.value = withSpring(clamp(bh, MIN_WIN, f.dy + f.dh - ny));
    setSelected(c.label);
  };

  useEffect(() => {
    if (!components.length) return;
    const t = setTimeout(() => {
      if (!userTouched.value) focusOn(components[0]);
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [components]);

  const movePan = useMemo(
    () =>
      Gesture.Pan()
        .onBegin(() => {
          "worklet";
          userTouched.value = 1;
          sx.value = wx.value;
          sy.value = wy.value;
        })
        .onUpdate(e => {
          "worklet";
          const f = frameSV.value;
          wx.value = clamp(sx.value + e.translationX, f.dx, f.dx + f.dw - ww.value);
          wy.value = clamp(sy.value + e.translationY, f.dy, f.dy + f.dh - wh.value);
        }),
    [wx, wy, ww, wh, sx, sy, frameSV, userTouched],
  );

  const resizePan = (left: boolean, top: boolean) =>
    Gesture.Pan()
      .onBegin(() => {
        "worklet";
        userTouched.value = 1;
        sx.value = wx.value;
        sy.value = wy.value;
        sw.value = ww.value;
        sh.value = wh.value;
      })
      .onUpdate(e => {
        "worklet";
        const f = frameSV.value;
        if (left) {
          const nx = clamp(
            sx.value + e.translationX,
            f.dx,
            sx.value + sw.value - MIN_WIN,
          );
          wx.value = nx;
          ww.value = sx.value + sw.value - nx;
        } else {
          ww.value = clamp(
            sw.value + e.translationX,
            MIN_WIN,
            f.dx + f.dw - sx.value,
          );
        }
        if (top) {
          const ny = clamp(
            sy.value + e.translationY,
            f.dy,
            sy.value + sh.value - MIN_WIN,
          );
          wy.value = ny;
          wh.value = sy.value + sh.value - ny;
        } else {
          wh.value = clamp(
            sh.value + e.translationY,
            MIN_WIN,
            f.dy + f.dh - sy.value,
          );
        }
      });

  const pans = useMemo(
    () => [resizePan(true, true), resizePan(false, true), resizePan(true, false), resizePan(false, false)],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [wx, wy, ww, wh, sx, sy, sw, sh, frameSV, userTouched],
  );
  /* eslint-enable react-hooks/immutability */

  const winStyle = useAnimatedStyle(() => ({
    left: wx.value,
    top: wy.value,
    width: ww.value,
    height: wh.value,
  }));

  const findItem = async () => {
    if (!uri || busy) return;
    setBusy(true);
    try {
      const f = frameSV.value;
      let out = uri;
      if (img && f.dw) {
        const nx = clamp((wx.value - f.dx) / f.dw, 0, 1);
        const ny = clamp((wy.value - f.dy) / f.dh, 0, 1);
        const nw = clamp(ww.value / f.dw, 0.05, 1 - nx);
        const nh = clamp(wh.value / f.dh, 0.05, 1 - ny);
        const res = await ImageManipulator.manipulateAsync(
          uri,
          [
            {
              crop: {
                originX: Math.round(nx * img.w),
                originY: Math.round(ny * img.h),
                width: Math.round(nw * img.w),
                height: Math.round(nh * img.h),
              },
            },
          ],
          { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG },
        );
        out = res.uri;
      }
      if (!(await submitSearchPhoto(out))) setBusy(false);
    } catch {
      setBusy(false);
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace("/image-search"));

  if (!uri) {
    return (
      <View style={[styles.page, styles.center]}>
        <StatusBar style="light" />
        <MaterialCommunityIcons name="image-off-outline" size={44} color="#8A8A96" />
        <Text style={styles.missText}>{t("si.no_photo_selected")}</Text>
        <Pressable style={styles.cta} onPress={() => router.replace("/image-search")}>
          <Text style={styles.ctaText}>{t("si.choose_photo")}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <StatusBar style="light" />

      {/* photo */}
      <View
        style={styles.stage}
        onLayout={e =>
          setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
        }
      >
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
        />

        {/* dots on detected items */}
        {frame &&
          components.map(c => {
            const cx = frame.dx + (c.x / 100) * frame.dw;
            const cy = frame.dy + (c.y / 100) * frame.dh;
            const on = selected === c.label;
            return (
              <Pressable
                key={c.label}
                onPress={() => focusOn(c)}
                style={[styles.dotWrap, { left: cx - 14, top: cy - 14 }]}
                hitSlop={8}
              >
                <View style={[styles.dot, on && styles.dotOn]} />
              </Pressable>
            );
          })}

        {/* draggable selection window */}
        {frame ? (
          <GestureDetector gesture={movePan}>
            <AnimatedView style={[styles.win, winStyle]}>
              {pans.map((p, i) => (
                <GestureDetector key={i} gesture={p}>
                  <View
                    style={[
                      styles.handle,
                      i === 0 && { left: -HANDLE / 2, top: -HANDLE / 2 },
                      i === 1 && { right: -HANDLE / 2, top: -HANDLE / 2 },
                      i === 2 && { left: -HANDLE / 2, bottom: -HANDLE / 2 },
                      i === 3 && { right: -HANDLE / 2, bottom: -HANDLE / 2 },
                    ]}
                  >
                    <View style={styles.handleDot} />
                  </View>
                </GestureDetector>
              ))}
            </AnimatedView>
          </GestureDetector>
        ) : null}

        {/* translucent header over the photo */}
        <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
          <Pressable onPress={back} hitSlop={8} style={styles.headerBtn} accessibilityLabel={t("si.back")}>
            <MaterialCommunityIcons name="chevron-left" size={30} color={theme.colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>{t("si.select_area")}</Text>
          <View style={styles.headerBtn} />
        </View>
      </View>

      {/* bottom: suggestion pills + find button */}
      <View style={[styles.panel, { paddingBottom: insets.bottom + 14 }]}>
        {detecting ? (
          <View style={styles.scanning}>
            <ActivityIndicator size="small" color={theme.colors.primary} />
            <Text style={styles.scanText}>{t("si.scanning_for_items")}</Text>
          </View>
        ) : components.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pills}
          >
            {components.map(c => {
              const on = selected === c.label;
              return (
                <Pressable
                  key={c.label}
                  onPress={() => focusOn(c)}
                  style={[styles.pill, on && styles.pillOn]}
                >
                  <Text style={[styles.pillText, on && styles.pillTextOn]}>
                    {c.label[0].toUpperCase() + c.label.slice(1)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : (
          <Text style={styles.hint}>
            {t("si.drag_the_box_over_the_item")}
          </Text>
        )}

        <Pressable
          style={[styles.findBtn, busy && { opacity: 0.6 }]}
          onPress={findItem}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.findText}>{t("si.find_item")}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#000" },
  center: { alignItems: "center", justifyContent: "center", gap: 12 },
  missText: { color: "#B4B4BE", fontSize: 15 },
  cta: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: 20,
    marginTop: 6,
  },
  ctaText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  stage: { flex: 1 },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 10,
    backgroundColor: "rgba(255,255,255,0.78)",
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  headerBtn: { width: 40, height: 38, alignItems: "center", justifyContent: "center" },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.text,
  },
  dotWrap: {
    position: "absolute",
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#fff",
    borderWidth: 3,
    borderColor: theme.colors.primary,
  },
  dotOn: {
    backgroundColor: theme.colors.primary,
    transform: [{ scale: 1.25 }],
  },
  win: {
    position: "absolute",
    borderWidth: 2,
    borderColor: "#fff",
    borderRadius: 10,
    backgroundColor: "rgba(37, 99, 235, 0.08)",
  },
  handle: {
    position: "absolute",
    width: HANDLE,
    height: HANDLE,
    alignItems: "center",
    justifyContent: "center",
  },
  handleDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#fff",
    borderWidth: 3,
    borderColor: theme.colors.primary,
  },
  panel: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
  },
  scanning: { flexDirection: "row", alignItems: "center", gap: 8, height: 34 },
  scanText: { color: "#6B7280", fontSize: 13, fontWeight: "600" },
  pills: { gap: 8, paddingRight: 8 },
  pill: {
    paddingHorizontal: 16,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F0F1F5",
    alignItems: "center",
    justifyContent: "center",
  },
  pillOn: { backgroundColor: theme.colors.primary },
  pillText: { fontSize: 13, fontWeight: "700", color: "#404040" },
  pillTextOn: { color: "#fff" },
  hint: { color: "#6B7280", fontSize: 13, fontWeight: "600", height: 34, textAlignVertical: "center" },
  findBtn: {
    height: 50,
    borderRadius: 25,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  findText: { color: "#fff", fontSize: 16, fontWeight: "800" },
});

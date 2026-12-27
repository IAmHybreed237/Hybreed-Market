import { mediaAsset } from "../lib/data";
import { useT } from "../lib/i18n";
import { Image } from "expo-image";
import React, { useEffect, useRef, useState } from "react";
import {
  Image as RNImage,
  LayoutChangeEvent,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Svg, { Line } from "react-native-svg";
import {
  createAnimatedComponent,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { CssGradient } from "./CssGradient";

const Sheet = createAnimatedComponent(View as any);
const ZoomBox = createAnimatedComponent(View as any);
const Backdrop = createAnimatedComponent(View as any);

const MAX_SCALE = 4;

/**
 * One zoomable photo inside the pager: pinch to zoom (the pinch's focal
 * movement drags the image too, like the system photo viewers), pan while
 * zoomed, double-tap to zoom in/out. Reports zoomed state so the parent
 * can freeze the page swipe while a photo is enlarged.
 */
const ZoomablePhoto = ({
  uri,
  h,
  onZoomChange,
  onSize,
}: {
  uri: string;
  h: number;
  onZoomChange: (zoomed: boolean) => void;
  onSize: (uri: string, aspect: number) => void;
}) => {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  const startFx = useSharedValue(0);
  const startFy = useSharedValue(0);
  // measured on the UI side so zoom bounds always match the real box
  const bw = useSharedValue(0);
  const bh = useSharedValue(0);
  const [zoomed, setZoomed] = useState(false);

  const report = (z: boolean) => {
    setZoomed(z);
    onZoomChange(z);
  };

  const clampXY = (s: number) => {
    "worklet";
    const mx = Math.max(0, (bw.value * s - bw.value) / 2);
    const my = Math.max(0, (bh.value * s - bh.value) / 2);
    tx.value = Math.min(mx, Math.max(-mx, tx.value));
    ty.value = Math.min(my, Math.max(-my, ty.value));
  };

  const pinch = Gesture.Pinch()
    .onStart(e => {
      startFx.value = e.focalX;
      startFy.value = e.focalY;
    })
    .onUpdate(e => {
      scale.value = Math.min(
        MAX_SCALE,
        Math.max(1, savedScale.value * e.scale),
      );
      // fingers moving together = drag the photo under them
      tx.value = savedX.value + (e.focalX - startFx.value);
      ty.value = savedY.value + (e.focalY - startFy.value);
      clampXY(scale.value);
    })
    .onEnd(() => {
      if (scale.value <= 1.02) {
        scale.value = withTiming(1);
        tx.value = withTiming(0);
        ty.value = withTiming(0);
        savedScale.value = 1;
        savedX.value = 0;
        savedY.value = 0;
        runOnJS(report)(false);
      } else {
        savedScale.value = scale.value;
        savedX.value = tx.value;
        savedY.value = ty.value;
        runOnJS(report)(true);
      }
    });

  const pan = Gesture.Pan()
    .enabled(zoomed)
    .onUpdate(e => {
      tx.value = savedX.value + e.translationX;
      ty.value = savedY.value + e.translationY;
      clampXY(scale.value);
    })
    .onEnd(() => {
      savedX.value = tx.value;
      savedY.value = ty.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(e => {
      if (savedScale.value > 1) {
        scale.value = withTiming(1);
        tx.value = withTiming(0);
        ty.value = withTiming(0);
        savedScale.value = 1;
        savedX.value = 0;
        savedY.value = 0;
        runOnJS(report)(false);
      } else {
        const s = 2.5;
        const mx = (bw.value * s - bw.value) / 2;
        const my = (bh.value * s - bh.value) / 2;
        // zoom toward the tapped point: it ends up centered (clamped to edges)
        const nx = Math.min(
          mx,
          Math.max(-mx, -(e.x - bw.value / 2) * (s - 1)),
        );
        const ny = Math.min(
          my,
          Math.max(-my, -(e.y - bh.value / 2) * (s - 1)),
        );
        scale.value = withTiming(s);
        tx.value = withTiming(nx);
        ty.value = withTiming(ny);
        savedScale.value = s;
        savedX.value = nx;
        savedY.value = ny;
        runOnJS(report)(true);
      }
    });

  const gesture = Gesture.Race(
    doubleTap,
    Gesture.Simultaneous(pinch, pan),
  );

  const anim = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <ZoomBox
        style={[{ width: "100%", height: h }, anim]}
        onLayout={(e: LayoutChangeEvent) => {
          bw.value = e.nativeEvent.layout.width;
          bh.value = e.nativeEvent.layout.height;
        }}
      >
        <Image
          source={{ uri: mediaAsset(uri, "full") }}
          style={{ width: "100%", height: "100%" }}
          contentFit="contain"
          transition={200}
          recyclingKey={uri}
          onLoad={e => {
            const s = e.source;
            if (s && s.width && s.height) onSize(uri, s.width / s.height);
          }}
        />
      </ZoomBox>
    </GestureDetector>
  );
};

const XIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24">
    <Line
      x1={18}
      y1={6}
      x2={6}
      y2={18}
      stroke="#fff"
      strokeWidth={2.2}
      strokeLinecap="round"
    />
    <Line
      x1={6}
      y1={6}
      x2={18}
      y2={18}
      stroke="#fff"
      strokeWidth={2.2}
      strokeLinecap="round"
    />
  </Svg>
);

/**
 * Fullscreen product photo viewer — port of the web ProductImageViewer
 * mobile rendering: black bottom sheet (92dvh, rounded top), gradient
 * header with "N / total" counter and close button, horizontal snap
 * track with object-contain images.
 */
export const ProductImageViewer = ({
  images,
  index = 0,
  onClose,
}: {
  images: string[];
  index?: number;
  onClose: () => void;
}) => {
  const tr = useT();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [idx, setIdx] = useState(index);
  const [pagerOn, setPagerOn] = useState(true);
  // uri -> w/h aspect, filled in as each photo loads
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const ty = useSharedValue(height);
  const op = useSharedValue(0); // backdrop fade
  const sheetH = useSharedValue(0);

  const boxW = width - 24;
  // the tallest a photo may render before the sheet would hit the status bar
  const maxImgH = height - insets.top - 8 - 56 - insets.bottom - 24;
  const imgH = (uri: string) => {
    const ar = ratios[uri];
    return Math.min(boxW / (ar && ar > 0 ? ar : 1), maxImgH);
  };
  // snug sheet: header + photo + slide padding + home indicator
  const targetH = 56 + imgH(images[idx] ?? "") + 24 + insets.bottom;
  // short sheets hug the bottom edge and feel stuck low — lift them so the
  // photo floats vertically centered in the space above the home indicator
  // (same trick as the system photo viewers). tall sheets stay put.
  const availH = height - insets.top - 8 - insets.bottom;
  const lift = Math.max(0, (availH - targetH) / 2);

  const started = useRef(false);

  // resolve every photo's aspect up front so neither the entrance nor
  // swiping has to resize the sheet after the fact
  useEffect(() => {
    images.forEach(uri =>
      RNImage.getSize(
        uri,
        (w, h) => w && h && setRatios(m => (m[uri] ? m : { ...m, [uri]: w / h })),
        () => {},
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = () => {
    if (started.current) return;
    started.current = true;
    sheetH.value = targetH;
    ty.value = withTiming(0, {
      duration: 300,
      easing: Easing.out(Easing.cubic),
    });
    op.value = withTiming(1, { duration: 280 });
  };

  // slide up once the opening photo's size is known (or give up waiting)
  const openingKnown = !!ratios[images[index] ?? ""];
  useEffect(() => {
    if (openingKnown) {
      start();
      return;
    }
    const t = setTimeout(start, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openingKnown]);

  useEffect(() => {
    if (!started.current) return;
    sheetH.value = withTiming(targetH, {
      duration: 180,
      easing: Easing.out(Easing.cubic),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetH]);

  const close = () => {
    op.value = withTiming(0, { duration: 220 });
    ty.value = withTiming(
      height,
      { duration: 250, easing: Easing.in(Easing.cubic) },
      finished => {
        if (finished) runOnJS(onClose)();
      },
    );
  };

  // the lift that centers short photos is added as black space inside the
  // sheet rather than translating it off the bottom edge — otherwise the
  // dimmed app shows through the gap beneath
  const sheetAnim = useAnimatedStyle(() => ({
    height: (sheetH.value || targetH) + lift,
    transform: [{ translateY: ty.value }],
  }));
  const bgAnim = useAnimatedStyle(() => ({ opacity: op.value * 0.85 }));

  if (!images.length) return null;

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== idx && i >= 0 && i < images.length) setIdx(i);
  };

  const onSize = (uri: string, ar: number) =>
    setRatios(m => (m[uri] ? m : { ...m, [uri]: ar }));

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={close}
    >
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close}>
          <Backdrop style={[StyleSheet.absoluteFill, styles.backdrop, bgAnim]} />
        </Pressable>
        <Sheet style={[styles.sheet, sheetAnim]}>
          {/* header: counter + close */}
          <View style={styles.header}>
            <CssGradient
              angle={97.26}
              stops={[
                { offset: 0, color: "#2563eb" },
                { offset: 0.35, color: "#1d4ed8" },
                { offset: 0.75, color: "#6d28d9" },
                { offset: 1, color: "#8b33ef" },
              ]}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.headerTint} pointerEvents="none" />
            <View style={styles.headerRow}>
              <Text style={styles.counter}>
                {idx + 1} / {images.length}
              </Text>
              <Pressable
                onPress={close}
                accessibilityLabel={tr("iv.close_photos")}
                style={styles.closeBtn}
              >
                <XIcon />
              </Pressable>
            </View>
          </View>

          {/* swipeable track — page swipe pauses while a photo is zoomed */}
          <ScrollView
            horizontal
            pagingEnabled
            scrollEnabled={pagerOn}
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={onScroll}
            contentOffset={{ x: index * width, y: 0 }}
            style={styles.track}
            decelerationRate="fast"
          >
            {images.map((src, i) => (
              <View key={src + i} style={[styles.slide, { width }]}>
                <ZoomablePhoto
                  uri={src}
                  h={imgH(src)}
                  onZoomChange={z => setPagerOn(!z)}
                  onSize={onSize}
                />
              </View>
            ))}
          </ScrollView>
          <View style={{ height: insets.bottom }} pointerEvents="none" />
        </Sheet>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end", backgroundColor: "transparent" },
  backdrop: { backgroundColor: "#000" },
  sheet: {
    width: "100%",
    backgroundColor: "#000",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: "hidden",
  },
  header: { height: 56, overflow: "hidden" },
  headerTint: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.05)",
  },
  headerRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  counter: {
    fontSize: 15,
    fontWeight: "500",
    color: "rgba(255,255,255,0.8)",
    fontVariant: ["tabular-nums"],
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  track: { flex: 1 },
  slide: {
    height: "100%",
    padding: 12,
    alignItems: "center",
    justifyContent: "flex-start",
  },
});

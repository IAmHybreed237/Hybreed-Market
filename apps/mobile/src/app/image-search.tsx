import { useT } from "../lib/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  CameraView,
  useCameraPermissions,
  type CameraType,
} from "expo-camera";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library/legacy";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  createAnimatedComponent,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { openItemSelector } from "../lib/imageSearch";
import { theme } from "../theme";

const AnimatedView = createAnimatedComponent(View as any);

const PAGE_SIZE = 60;
const COLS = 4;
const GAP = 6;
const SIDE = 12;

type Flash = "off" | "on" | "auto";
const FLASH_ORDER: Flash[] = ["off", "on", "auto"];
const FLASH_ICON = {
  off: "flash-off",
  on: "flash",
  auto: "flash-auto",
} as const;

// Approximate steps; expo-camera zoom is a 0-1 fraction of the device max.
const ZOOM_STEPS = [
  { label: "1x", value: 0 },
  { label: "2x", value: 0.1 },
  { label: "3x", value: 0.2 },
];

const SPRING = { damping: 36, stiffness: 240 };

export default function ImageSearchScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const HEADER_H = insets.top + 50;
  const HALF = Math.round(height * 0.5);
  const FULL = height - HEADER_H;
  const PEEK = 64 + insets.bottom;
  const CAM_TOP = HEADER_H + 8;
  const thumb = (width - SIDE * 2 - GAP * (COLS - 1)) / COLS;

  const [camPerm, requestCamPerm] = useCameraPermissions();
  const [camOpen, setCamOpen] = useState(false);
  const [facing, setFacing] = useState<CameraType>("back");
  const [flash, setFlash] = useState<Flash>("off");
  const [zoomIdx, setZoomIdx] = useState(0);
  const cameraRef = useRef<CameraView>(null);
  const [busy, setBusy] = useState(false);

  const [libPerm, requestLibPerm] = MediaLibrary.usePermissions();
  const [assets, setAssets] = useState<MediaLibrary.Asset[]>([]);
  const cursor = useRef<string | undefined>(undefined);
  const hasNext = useRef(true);
  const loading = useRef(false);

  // Sheet height rests at `minH` (HALF, or PEEK once the camera is open) and
  // can be dragged up to FULL, just under the header.
  const sheetH = useSharedValue(HALF);
  const minH = useSharedValue(HALF);
  const startH = useSharedValue(HALF);
  const touchY0 = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const [expanded, setExpanded] = useState(false);

  useAnimatedReaction(
    () => sheetH.value >= FULL - 1,
    (on, prev) => {
      if (on !== prev) runOnJS(setExpanded)(on);
    },
    [FULL],
  );

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: e => {
      scrollY.value = e.contentOffset.y;
    },
  });

  /* eslint-disable react-hooks/immutability -- shared values are written from gesture worklets and handlers */
  const openCamera = useCallback(() => {
    if (camPerm && !camPerm.granted && camPerm.canAskAgain) requestCamPerm();
    setCamOpen(true);
    minH.value = PEEK;
    sheetH.value = withSpring(PEEK, SPRING);
  }, [camPerm, requestCamPerm, minH, sheetH, PEEK]);

  // Pulling the gallery up while the camera is open first returns the camera
  // to its idle overlay; the next pull expands the gallery over it.
  const collapseCamera = useCallback(() => {
    setCamOpen(false);
    minH.value = HALF;
  }, [HALF, minH]);

  const showGallery = useCallback(() => {
    setCamOpen(false);
    minH.value = HALF;
    sheetH.value = withSpring(HALF, SPRING);
  }, [HALF, minH, sheetH]);

  // The sheet claims every upward drag until it reaches the header; only then
  // does the grid itself scroll. When expanded and scrolled to the top, a
  // downward drag pulls the sheet back to its resting height.
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .manualActivation(true)
        .onTouchesDown(e => {
          "worklet";
          startH.value = sheetH.value;
          touchY0.value = e.allTouches[0]?.absoluteY ?? 0;
        })
        .onTouchesMove((e, mgr) => {
          "worklet";
          const y = e.allTouches[0]?.absoluteY;
          if (y === undefined) return;
          const dy = y - touchY0.value;
          if (Math.abs(dy) < 8) return;
          // While expanded, the sheet only takes downward pulls started at the
          // top of the grid; every other drag belongs to the grid's scrolling.
          if (startH.value >= FULL - 1 && !(dy > 0 && scrollY.value <= 0)) {
            mgr.fail();
          } else {
            mgr.activate();
          }
        })
        .onUpdate(e => {
          "worklet";
          const cap = camOpen ? HALF : FULL;
          if (startH.value >= FULL - 1) {
            if (scrollY.value <= 0 && e.translationY > 0) {
              sheetH.value = Math.min(
                cap,
                Math.max(PEEK, FULL - e.translationY),
              );
            }
          } else {
            sheetH.value = Math.min(
              cap,
              Math.max(PEEK, startH.value - e.translationY),
            );
          }
        })
        .onEnd(e => {
          "worklet";
          if (Math.abs(sheetH.value - startH.value) < 1) return;
          if (camOpen) {
            const up = e.velocityY < -400 || sheetH.value > (PEEK + HALF) / 2;
            sheetH.value = withSpring(up ? HALF : PEEK, SPRING);
            if (up) runOnJS(collapseCamera)();
            return;
          }
          // Resting heights are FULL / HALF / PEEK — landing on PEEK opens the camera.
          let target = FULL;
          if (e.velocityY < -400) {
            target = FULL;
          } else if (e.velocityY > 400) {
            target = startH.value > HALF + 1 ? HALF : PEEK;
          } else {
            const dFull = Math.abs(sheetH.value - FULL);
            const dHalf = Math.abs(sheetH.value - HALF);
            const dPeek = Math.abs(sheetH.value - PEEK);
            target =
              dFull <= dHalf && dFull <= dPeek
                ? FULL
                : dPeek < dHalf
                  ? PEEK
                  : HALF;
          }
          if (target === PEEK) runOnJS(openCamera)();
          else sheetH.value = withSpring(target, SPRING);
        }),
    [
      FULL,
      HALF,
      PEEK,
      camOpen,
      openCamera,
      collapseCamera,
      sheetH,
      startH,
      scrollY,
      touchY0,
    ],
  );
  /* eslint-enable react-hooks/immutability */

  const sheetStyle = useAnimatedStyle(() => ({ height: sheetH.value }));
  // camera window always fills the space between header and sheet
  const camBoxStyle = useAnimatedStyle(() => ({ bottom: sheetH.value }));
  const controlsStyle = useAnimatedStyle(() => ({
    bottom: sheetH.value + 18,
    opacity: interpolate(
      sheetH.value,
      [minH.value, minH.value + 90],
      [1, 0],
      Extrapolation.CLAMP,
    ),
  }));

  // Ask once on open so the preview is already live under the idle overlay.
  const askedCam = useRef(false);
  useEffect(() => {
    if (askedCam.current || !camPerm) return;
    if (!camPerm.granted && camPerm.canAskAgain) {
      askedCam.current = true;
      requestCamPerm();
    }
  }, [camPerm, requestCamPerm]);

  const loadMore = useCallback(async () => {
    if (loading.current || !hasNext.current) return;
    loading.current = true;
    try {
      const page = await MediaLibrary.getAssetsAsync({
        first: PAGE_SIZE,
        after: cursor.current,
        mediaType: "photo",
        sortBy: [[MediaLibrary.SortBy.creationTime, false]],
      });
      cursor.current = page.endCursor;
      hasNext.current = page.hasNextPage;
      setAssets(prev => [...prev, ...page.assets]);
    } catch {
      hasNext.current = false;
    } finally {
      loading.current = false;
    }
  }, []);

  useEffect(() => {
    if (libPerm?.granted) loadMore();
  }, [libPerm?.granted, loadMore]);

  const capture = async () => {
    if (busy || !cameraRef.current) return;
    setBusy(true);
    try {
      const pic = await cameraRef.current.takePictureAsync({
        quality: 0.7,
        skipProcessing: true,
      });
      if (pic?.uri) openItemSelector(pic.uri);
      setBusy(false);
    } catch {
      setBusy(false);
    }
  };

  const pickAsset = async (a: MediaLibrary.Asset) => {
    if (busy) return;
    setBusy(true);
    let uri = a.uri;
    try {
      const info = await MediaLibrary.getAssetInfoAsync(a);
      uri = info.localUri ?? a.uri;
    } catch {
      // fall back to the asset uri
    }
    openItemSelector(uri);
    setBusy(false);
  };

  const browseSystemPicker = async () => {
    if (busy) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    const asset = res.assets?.[0];
    if (res.canceled || !asset?.uri) return;
    openItemSelector(asset.uri);
  };

  const cycleFlash = () =>
    setFlash(f => FLASH_ORDER[(FLASH_ORDER.indexOf(f) + 1) % FLASH_ORDER.length]);
  const cycleZoom = () => setZoomIdx(i => (i + 1) % ZOOM_STEPS.length);

  const permissionBlock = (
    <View style={styles.permBox}>
      <MaterialCommunityIcons name="image-multiple-outline" size={40} color="#B4B4BE" />
      <Text style={styles.permText}>
        {t("is.allow_photo_access_to_pick")}
      </Text>
      <Pressable style={styles.permBtn} onPress={requestLibPerm}>
        <Text style={styles.permBtnText}>{t("is.allow_access")}</Text>
      </Pressable>
      <Pressable onPress={browseSystemPicker} hitSlop={8}>
        <Text style={styles.permLink}>{t("is.browse_with_the_system_pic")}</Text>
      </Pressable>
    </View>
  );

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />

      {/* camera window: live preview, dimmed under a light overlay until tapped */}
      <AnimatedView style={[styles.camera, { top: CAM_TOP }, camBoxStyle]}>
        {camPerm?.granted && !expanded ? (
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing={facing}
            flash={camOpen ? flash : "off"}
            zoom={ZOOM_STEPS[zoomIdx].value}
          />
        ) : null}
        {!camOpen ? (
          <Pressable
            style={[
              StyleSheet.absoluteFill,
              styles.idle,
              !camPerm?.granted && styles.idleNoCam,
            ]}
            onPress={openCamera}
            accessibilityLabel={t("is.open_camera")}
          >
            <View style={styles.idleCircle}>
              <MaterialCommunityIcons name="camera-outline" size={34} color="#fff" />
            </View>
            <Text style={styles.idleText}>{t("is.camera")}</Text>
          </Pressable>
        ) : !camPerm?.granted ? (
          <View style={styles.camPerm}>
            <MaterialCommunityIcons name="camera-off-outline" size={44} color="#8A8A96" />
            <Text style={styles.camPermText}>
              {t("is.allow_camera_access_to_sea")}
            </Text>
            {camPerm ? (
              <Pressable style={styles.permBtn} onPress={requestCamPerm}>
                <Text style={styles.permBtnText}>{t("is.allow_camera")}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </AnimatedView>

      {/* control row rides on top of the sheet edge */}
      {camOpen && camPerm?.granted ? (
        <AnimatedView
          pointerEvents={expanded ? "none" : "box-none"}
          style={[styles.controls, controlsStyle]}
        >
          <View style={[styles.controlGroup, { justifyContent: "flex-start" }]}>
            <Pressable
              onPress={showGallery}
              style={styles.roundBtn}
              accessibilityLabel={t("is.gallery")}
              hitSlop={6}
            >
              <MaterialCommunityIcons name="image-multiple-outline" size={22} color="#fff" />
            </Pressable>
            <Pressable
              onPress={cycleZoom}
              style={styles.roundBtn}
              accessibilityLabel={t("is.zoom")}
              hitSlop={6}
            >
              <Text style={styles.zoomText}>{ZOOM_STEPS[zoomIdx].label}</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={capture}
            style={styles.shutterOuter}
            accessibilityLabel={t("is.take_photo")}
          >
            <View style={styles.shutterInner} />
          </Pressable>

          <View style={[styles.controlGroup, { justifyContent: "flex-end" }]}>
            <Pressable
              onPress={cycleFlash}
              style={styles.roundBtn}
              accessibilityLabel={`Flash ${flash}`}
              hitSlop={6}
            >
              <MaterialCommunityIcons name={FLASH_ICON[flash]} size={22} color="#fff" />
            </Pressable>
            <Pressable
              onPress={() => setFacing(f => (f === "back" ? "front" : "back"))}
              style={styles.roundBtn}
              accessibilityLabel={t("is.flip_camera")}
              hitSlop={6}
            >
              <MaterialCommunityIcons name="camera-flip-outline" size={22} color="#fff" />
            </Pressable>
          </View>
        </AnimatedView>
      ) : null}

      {/* gallery sheet */}
      <GestureDetector gesture={Gesture.Simultaneous(pan, Gesture.Native())}>
        <AnimatedView style={[styles.sheet, sheetStyle]}>
          <View style={styles.handle} />
          <Pressable onPress={camOpen && !expanded ? showGallery : undefined}>
            <Text style={styles.sheetTitle}>{t("is.choose_photo_from_gallery")}</Text>
          </Pressable>
          {libPerm?.granted ? (
            <Animated.FlatList
              data={assets}
              keyExtractor={a => a.id}
              numColumns={COLS}
              columnWrapperStyle={{ gap: GAP }}
              ItemSeparatorComponent={() => <View style={{ height: GAP }} />}
              renderItem={({ item }) => (
                <Pressable onPress={() => pickAsset(item)}>
                  <Image
                    source={{ uri: item.uri }}
                    style={{
                      width: thumb,
                      height: thumb * 1.3,
                      backgroundColor: "#EEE",
                      borderRadius: 8,
                    }}
                    contentFit="cover"
                    recyclingKey={item.id}
                  />
                </Pressable>
              )}
              scrollEnabled={expanded}
              bounces={false}
              overScrollMode="never"
              onScroll={scrollHandler}
              scrollEventThrottle={16}
              onEndReached={loadMore}
              onEndReachedThreshold={0.6}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingBottom: insets.bottom + 16,
                paddingHorizontal: SIDE,
              }}
              ListEmptyComponent={
                <Text style={styles.emptyText}>{t("is.no_photos_found")}</Text>
              }
            />
          ) : (
            permissionBlock
          )}
        </AnimatedView>
      </GestureDetector>

      {/* header */}
      <View style={[styles.header, { height: HEADER_H, paddingTop: insets.top }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
          hitSlop={8}
          style={styles.headerBtn}
          accessibilityLabel={t("is.close")}
        >
          <MaterialCommunityIcons name="close" size={28} color={theme.colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t("is.image_search")}</Text>
        <View style={styles.headerBtn} />
      </View>

      {busy ? (
        <View style={styles.busy} pointerEvents="auto">
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.busyText}>{t("is.preparing")}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    backgroundColor: theme.colors.background,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    zIndex: 5,
  },
  headerBtn: { width: 40, height: 38, alignItems: "center", justifyContent: "center" },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.text,
  },
  camera: {
    position: "absolute",
    left: 0,
    right: 0,
    backgroundColor: "#F5F6F8",
    borderRadius: 22,
    overflow: "hidden",
  },
  idle: {
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "rgba(247, 248, 250, 0.5)",
  },
  idleNoCam: { backgroundColor: "#F5F6F8" },
  idleCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "rgba(0, 0, 0, 0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  idleText: { color: "#FFFFFF", fontSize: 18, fontWeight: "700" },
  camPerm: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 32,
    paddingTop: 20,
  },
  camPermText: { color: "#B4B4BE", fontSize: 14, textAlign: "center" },
  controls: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    zIndex: 2,
  },
  controlGroup: { width: 92, flexDirection: "row", alignItems: "center", gap: 12 },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  zoomText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  shutterOuter: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 4,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#fff" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: "hidden",
    zIndex: 3,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#D4D4DA",
    marginTop: 8,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.text,
    textAlign: "center",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  emptyText: { textAlign: "center", color: "#8A8A96", fontSize: 14, paddingTop: 32 },
  permBox: { alignItems: "center", gap: 10, paddingHorizontal: 32, paddingTop: 24 },
  permText: { color: "#6B7280", fontSize: 14, textAlign: "center" },
  permBtn: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 20,
  },
  permBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  permLink: { color: theme.colors.primary, fontSize: 13, fontWeight: "600" },
  busy: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    zIndex: 10,
  },
  busyText: { color: "#fff", fontSize: 14, fontWeight: "600" },
});

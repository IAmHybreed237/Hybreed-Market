import React from "react";
import { StyleSheet, View } from "react-native";

const STRIPS = 32;

const hexToRgb = (hex: string) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const mix = (a: number[], b: number[], t: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;

const colorAt = (stops: number[][], t: number) => {
  const seg = (stops.length - 1) * t;
  const i = Math.min(Math.floor(seg), stops.length - 2);
  return mix(stops[i], stops[i + 1], seg - i);
};

/** Horizontal left-to-right gradient built from plain Views (works in Expo Go). */
export const HorizontalGradient = ({ colors }: { colors: string[] }) => {
  const stops = colors.map(hexToRgb);
  return (
    <View style={styles.row} pointerEvents="none">
      {Array.from({ length: STRIPS }).map((_, i) => (
        <View
          key={i}
          style={{ flex: 1, backgroundColor: colorAt(stops, i / (STRIPS - 1)) }}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, flexDirection: "row" },
});

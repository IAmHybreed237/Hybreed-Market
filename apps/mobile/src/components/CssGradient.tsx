import React, { useId, useState } from "react";
import { LayoutChangeEvent, StyleSheet, View, ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

export type GradientStop = { offset: number; color: string };

type Rgba = { r: number; g: number; b: number; a: number };

const parseColor = (input: string): Rgba => {
  const s = input.trim();
  const hex = s.match(/^#([0-9a-f]{3,8})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3 || h.length === 4) {
      h = h
        .split("")
        .map(c => c + c)
        .join("");
    }
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }
  const rgb = s.match(/^rgba?\(([^)]+)\)$/i);
  if (rgb) {
    const parts = rgb[1].split(",").map(p => parseFloat(p));
    return {
      r: parts[0] ?? 0,
      g: parts[1] ?? 0,
      b: parts[2] ?? 0,
      a: parts.length > 3 ? parts[3] : 1,
    };
  }
  return { r: 0, g: 0, b: 0, a: 1 };
};

/**
 * Renders a CSS `linear-gradient(<angle>deg, ...)` exactly: angle uses the CSS
 * convention (0deg = to top, 90deg = to right, clockwise positive) and the
 * gradient line passes through the view center, matching browser behavior.
 */
export const CssGradient = ({
  angle,
  stops,
  style,
}: {
  angle: number;
  stops: GradientStop[];
  style?: ViewStyle;
}) => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [size, setSize] = useState({ w: 0, h: 0 });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
  };

  const rad = (angle * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const half =
    size.w > 0 && size.h > 0
      ? (size.w * Math.abs(dx) + size.h * Math.abs(dy)) / 2
      : 0;
  const cx = size.w / 2;
  const cy = size.h / 2;
  const x1 = cx - dx * half;
  const y1 = cy - dy * half;
  const x2 = cx + dx * half;
  const y2 = cy + dy * half;

  return (
    <View style={[StyleSheet.absoluteFill, style]} onLayout={onLayout} pointerEvents="none">
      {size.w > 0 && size.h > 0 && (
        <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient
              id={id}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              gradientUnits="userSpaceOnUse"
            >
              {stops.map((s, i) => {
                const c = parseColor(s.color);
                return (
                  <Stop
                    key={i}
                    offset={s.offset}
                    stopColor={`rgb(${c.r},${c.g},${c.b})`}
                    stopOpacity={c.a}
                  />
                );
              })}
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={size.w} height={size.h} fill={`url(#${id})`} />
        </Svg>
      )}
    </View>
  );
};

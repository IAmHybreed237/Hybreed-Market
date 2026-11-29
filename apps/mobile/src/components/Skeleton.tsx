import React, { useEffect, useState } from "react";
import {
  Animated,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from "react-native";

export const SkeletonBox = ({
  style,
  color = "#E5E5EA",
}: {
  style?: StyleProp<ViewStyle>;
  color?: string;
}) => {
  const [opacity] = useState(() => new Animated.Value(0.5));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.5,
          duration: 750,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[styles.box, { backgroundColor: color }, style, { opacity }]}
    />
  );
};

const styles = StyleSheet.create({
  box: { borderRadius: 8 },
});

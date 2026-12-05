import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { LANGUAGES, useLanguage } from "../lib/i18n";

/**
 * Globe icon + dropdown for switching the UI language. Lives in the home
 * header next to the bell. The dropdown is a lightweight anchored overlay —
 * no navigation, no sheet animation machinery.
 */

const GlobeIcon = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"
      stroke="#FFFFFF"
      strokeWidth={1.8}
    />
    <Path
      d="M3.5 9h17M3.5 15h17"
      stroke="#FFFFFF"
      strokeWidth={1.8}
      strokeLinecap="round"
    />
    <Path
      d="M12 3a13.7 13.7 0 0 1 3.6 9 13.7 13.7 0 0 1-3.6 9 13.7 13.7 0 0 1-3.6-9A13.7 13.7 0 0 1 12 3z"
      stroke="#FFFFFF"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
  </Svg>
);

const CheckIcon = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20 6L9 17l-5-5"
      stroke="#2563EB"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export function LanguageMenu() {
  const insets = useSafeAreaInsets();
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);

  const pick = (id: (typeof LANGUAGES)[number]["id"]) => {
    setLanguage(id);
    setOpen(false);
  };

  return (
    <>
      <Pressable
        style={styles.trigger}
        onPress={() => setOpen(true)}
        accessibilityLabel={t("language.title")}
        hitSlop={6}
      >
        <GlobeIcon />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={[styles.dropdown, { top: insets.top + 44 }]}>
            {LANGUAGES.map(lang => {
              const active = language === lang.id;
              return (
                <Pressable
                  key={lang.id}
                  style={styles.option}
                  onPress={() => pick(lang.id)}
                >
                  <Text
                    style={[styles.optionText, active && styles.optionTextActive]}
                  >
                    {t(lang.labelKey)}
                  </Text>
                  {active ? <CheckIcon /> : null}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.15)",
  },
  dropdown: {
    position: "absolute",
    right: 10,
    minWidth: 168,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingVertical: 6,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  optionText: {
    fontSize: 15,
    color: "#1F1F23",
  },
  optionTextActive: {
    fontWeight: "700",
    color: "#2563EB",
  },
});

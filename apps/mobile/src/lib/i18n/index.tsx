import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { en, type TranslationKey } from "./en";
export type { TranslationKey } from "./en";
import { fr } from "./fr";

/**
 * Hybreed's tiny i18n engine — deliberately a dictionary lookup, not i18next.
 *
 * Rules of the system:
 * - All languages are bundled in the app binary. Nothing is ever fetched.
 * - English is the fallback for every missing key, so partial translations
 *   never break the UI.
 * - Device locale only decides the *initial* language; once the user picks
 *   manually, that choice is persisted and wins forever.
 * - Pidgin ("pcm") exists in the type system from day one but ships without
 *   a dictionary until the translations are written — selecting it before
 *   then simply falls back to English per-key.
 */

export type Language = "en" | "fr" | "pcm";

export const LANGUAGES: { id: Language; labelKey: TranslationKey }[] = [
  { id: "en", labelKey: "language.english" },
  { id: "fr", labelKey: "language.french" },
  { id: "pcm", labelKey: "language.pidgin" },
];

const STORAGE_KEY = "hybreed_language";

const DICTS: Record<Language, Partial<Record<TranslationKey, string>>> = {
  en,
  fr,
  pcm: {},
};

const detectDeviceLanguage = (): Language => {
  try {
    const tag = getLocales()[0]?.languageCode?.toLowerCase();
    if (tag === "fr") return "fr";
  } catch {}
  return "en";
};

// module-level mirror of the active language — lets plain functions outside
// React (data helpers, formatters) translate without a hook. The provider
// keeps it in sync; the device guess is the initial value.
let activeLanguage: Language = detectDeviceLanguage();

const translate = (
  lang: Language,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string => {
  let out = DICTS[lang][key] ?? en[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      out = out.replaceAll(`{{${name}}}`, String(value));
    }
  }
  return out;
};

/**
 * Translate outside React. Use sparingly — strings translated this way are
 * frozen at call time and don't re-render on language change, so prefer
 * useT() anywhere a component can carry it.
 */
export function gt(key: TranslationKey, vars?: Record<string, string | number>): string {
  return translate(activeLanguage, key, vars);
}

/** BCP-47 tag of the active language, for Intl formatters outside React. */
export function languageTag(): string {
  return activeLanguage === "pcm" ? "en" : activeLanguage;
}

type I18nContextValue = {
  language: Language;
  setLanguage: (lang: Language) => void;
  /** Translate a key, interpolating {{vars}} if given. */
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(detectDeviceLanguage);

  // A saved manual choice beats device detection. Loaded once at startup;
  // until it resolves the device guess is already on screen — no flash of
  // loading UI, worst case the language corrects itself a frame later.
  useEffect(() => {
    activeLanguage = language;
  }, [language]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(saved => {
        if (saved === "en" || saved === "fr" || saved === "pcm") {
          setLanguageState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    AsyncStorage.setItem(STORAGE_KEY, lang).catch(() => {});
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(language, key, vars),
    [language],
  );

  const value = useMemo(
    () => ({ language, setLanguage, t }),
    [language, setLanguage, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useLanguage must be used inside LanguageProvider");
  return ctx;
}

/** Convenience hook for components that only need translation. */
export function useT() {
  return useLanguage().t;
}

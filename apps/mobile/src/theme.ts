// Hybreed brand theme — mirrors apps/storefront/src/app/colors.css
export const colors = {
  brand: {
    50: "#F5FAFF",
    100: "#EFF6FF",
    200: "#DBEAFE",
    300: "#BFDBFE",
    400: "#93C5FD",
    500: "#60A5FA",
    600: "#3B82F6",
    700: "#1E40AF",
    800: "#1D4ED8",
    900: "#2563EB", // primary action color (matches --bg-action-primary)
  },
  neutral: {
    0: "#FFFFFF",
    25: "#F7F7F7",
    50: "#EEEEEE",
    100: "#E2E2E2",
    200: "#C6C6C6",
    300: "#A3A3A3",
    400: "#737373",
    500: "#525252",
    600: "#404040",
    700: "#262626",
    800: "#1B1B1B",
    900: "#161616",
    1000: "#090909",
  },
  red: {
    50: "#FEF4F2",
    500: "#D92D20",
    600: "#BB251A",
  },
  green: {
    50: "#ECFDF4",
    500: "#17A34A",
    700: "#15803D",
  },
  yellow: {
    50: "#FFFBED",
    500: "#F79009",
    700: "#9D5315",
  },
} as const;

export const theme = {
  colors: {
    primary: colors.brand[900],
    primaryPressed: colors.brand[800],
    background: colors.neutral[0],
    backgroundSecondary: colors.neutral[25],
    surface: colors.neutral[0],
    border: colors.neutral[100],
    text: colors.neutral[900],
    textSecondary: colors.neutral[500],
    textTertiary: colors.neutral[400],
    danger: colors.red[600],
    success: colors.green[700],
    warning: colors.yellow[700],
    tabActive: colors.brand[900],
    tabInactive: "#6B7280", // matches MobileBottomNav inactive gray
    badge: "#EF4444",
    brand: colors.brand,
    neutral: colors.neutral,
    red: colors.red,
    green: colors.green,
    yellow: colors.yellow,
  },
  spacing: (n: number) => n * 4,
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
  },
} as const;

export type Theme = typeof theme;

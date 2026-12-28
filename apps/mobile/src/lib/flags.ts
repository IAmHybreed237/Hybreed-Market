import type { SiteFlag } from "./data";

export type GradientStop = { offset: number; color: string };

/** The single live campaign flag, if any — the API enforces one-at-a-time. */
export const activeFlag = (flags: SiteFlag[]): SiteFlag | undefined =>
  flags.find(f => f.enabled && f.key !== "default");

/** The fallback artwork shown when no campaign is live. */
export const defaultFlag = (flags: SiteFlag[]): SiteFlag | undefined =>
  flags.find(f => f.key === "default");

/** "christmas_ny" -> "Christmas Ny" — fallback title when no label is set. */
export const prettifyKey = (key: string): string =>
  key
    .split("_")
    .map(w => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");

/**
 * Gradient stops for a flag's custom header color: both colors = gradient,
 * only color1 = solid, neither = caller's default fallback stops.
 */
export const flagGradient = (
  color1: string | undefined,
  color2: string | undefined,
  fallback: GradientStop[],
): GradientStop[] => {
  if (!color1) return fallback;
  return [
    { offset: 0, color: color1 },
    { offset: 1, color: color2 ?? color1 },
  ];
};

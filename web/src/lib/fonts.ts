/**
 * Typography settings: three fonts set apart, as in an editor's settings.
 *
 * - UI: the workbench's text (lists, menus, headers). Family only; the UI's
 *   sizes are fixed pixels, so the browser's zoom scales it.
 * - Reading: rendered Markdown. Family, size and line height.
 * - Code: code views, diffs and code in Markdown, also the monospaced bits of
 *   the UI (paths, commit ids). Family, size, line height and ligatures.
 *
 * They are applied as CSS variables on `<html>` (globals.css holds the
 * defaults, the same values as `FONT_DEFAULTS`): `--app-font-*`, which the
 * Tailwind font utilities and the Markdown styles read, and the `--diffs-*`
 * variables that @pierre/diffs reads.
 */

export type FontSettings = {
  /** Font family names, comma-separated; "" is the default of each. */
  uiFont: string;
  readingFont: string;
  /** In px. */
  readingFontSize: number;
  /** A multiple of the font size. */
  readingLineHeight: number;
  codeFont: string;
  /** In px. */
  codeFontSize: number;
  /** A multiple of the font size; rounded to whole pixels (`codeLineHeightPx`). */
  codeLineHeight: number;
  /** Programming ligatures (`=>`, `!=`), for fonts that have them. */
  codeLigatures: boolean;
};

export const FONT_DEFAULTS: FontSettings = {
  uiFont: "",
  readingFont: "",
  readingFontSize: 15,
  readingLineHeight: 1.75,
  codeFont: "",
  codeFontSize: 13,
  codeLineHeight: 1.7,
  codeLigatures: false,
};

/** The settings each part of the settings page resets together. */
export const FONT_GROUPS = {
  ui: ["uiFont"],
  reading: ["readingFont", "readingFontSize", "readingLineHeight"],
  code: ["codeFont", "codeFontSize", "codeLineHeight", "codeLigatures"],
} as const satisfies Record<string, readonly (keyof FontSettings)[]>;

export type FontGroup = keyof typeof FONT_GROUPS;

export const FONT_SIZE_LIMITS = {
  readingFontSize: { min: 12, max: 24 },
  codeFontSize: { min: 10, max: 24 },
} as const;

/**
 * The bundled iA Writer typefaces (app/layout.tsx), by the name shown in the
 * settings. next/font gives them generated family names, reachable only
 * through these variables.
 */
export const BUNDLED_FONTS: Record<string, string> = {
  "iA Writer Quattro": "var(--font-quattro)",
  "iA Writer Duo": "var(--font-duo)",
  "iA Writer Mono": "var(--font-ia-mono)",
};

/** Generic families: written unquoted, and always present. */
export const GENERIC_FAMILIES = new Set([
  "sans-serif",
  "serif",
  "monospace",
  "system-ui",
  "ui-sans-serif",
  "ui-serif",
  "ui-monospace",
]);

/** What follows a chosen family, so a missing font or glyph (Chinese in a Latin font) still shows. */
const SANS_FALLBACK = 'var(--font-quattro), "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif';
const MONO_FALLBACK = 'var(--font-ia-mono), "SF Mono", Menlo, monospace';

/** The names in a comma-separated family list, unquoted. */
export function fontNames(value: string) {
  return value
    .split(",")
    .map((n) => n.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
}

/** A CSS `font-family` value: the names given (bundled, generic or quoted), then the fallback. */
export function fontFamilyValue(value: string, fallback: string) {
  const list = fontNames(value).map(
    (n) => BUNDLED_FONTS[n] ?? (GENERIC_FAMILIES.has(n) ? n : `"${n.replace(/["\\]/g, "")}"`),
  );
  return [...list, fallback].join(", ");
}

/**
 * Code line height in whole pixels. CodeView's virtualizer sizes the scroll
 * area from this number (`itemMetrics.lineHeight`), so it must equal the CSS
 * line height; a fraction would drift over a long file and leave its last
 * lines unreachable.
 */
export function codeLineHeightPx({
  codeFontSize,
  codeLineHeight,
}: Pick<FontSettings, "codeFontSize" | "codeLineHeight">) {
  return Math.round(codeFontSize * codeLineHeight);
}

/** Whether any setting of the given keys differs between two states. */
export function fontsDiffer(a: FontSettings, b: FontSettings, keys: readonly (keyof FontSettings)[] = KEYS) {
  return keys.some((k) => a[k] !== b[k]);
}

const KEYS = Object.keys(FONT_DEFAULTS) as (keyof FontSettings)[];

/**
 * Write the fonts to the CSS variables on `<html>`. A setting left at its
 * default removes its variable, so globals.css stays the one place for defaults.
 */
export function applyFonts(f: FontSettings) {
  if (typeof document === "undefined") return;
  const style = document.documentElement.style;
  const put = (name: string, value: string | null) =>
    value === null ? style.removeProperty(name) : style.setProperty(name, value);
  const d = FONT_DEFAULTS;

  // a chosen UI or reading font also takes the headings, which default to iA Writer Duo
  const ui = f.uiFont ? fontFamilyValue(f.uiFont, SANS_FALLBACK) : null;
  put("--app-font-ui", ui);
  put("--app-font-ui-heading", ui);

  const reading = f.readingFont ? fontFamilyValue(f.readingFont, SANS_FALLBACK) : null;
  put("--app-font-reading", reading);
  // without a reading font the body reads in the UI font, and so do the headings
  put("--app-font-reading-heading", reading ?? ui);
  put("--app-reading-size", f.readingFontSize !== d.readingFontSize ? `${f.readingFontSize}px` : null);
  put("--app-reading-line-height", f.readingLineHeight !== d.readingLineHeight ? String(f.readingLineHeight) : null);

  put("--app-font-code", f.codeFont ? fontFamilyValue(f.codeFont, MONO_FALLBACK) : null);
  put("--diffs-font-size", f.codeFontSize !== d.codeFontSize ? `${f.codeFontSize}px` : null);
  put("--diffs-line-height", fontsDiffer(f, d, ["codeFontSize", "codeLineHeight"]) ? `${codeLineHeightPx(f)}px` : null);
  // contextual alternates carry most coding fonts' ligatures, so both go off by default
  put("--diffs-font-features", f.codeLigatures ? "normal" : null);
}

/**
 * Whether a font is installed, by measuring: a string drawn in `"Name", x`
 * has the width of the generic font `x` alone when the font is missing.
 * Two generic fonts, so a font that happens to match one is still found.
 * Bundled and generic families are always there.
 */
export function isFontInstalled(name: string) {
  if (name in BUNDLED_FONTS || GENERIC_FAMILIES.has(name)) return true;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return true;
  const sample = "mmmmmmmmmmlli10OO=>-><=汉字";
  return ["monospace", "serif"].some((generic) => {
    ctx.font = `72px ${generic}`;
    const base = ctx.measureText(sample).width;
    ctx.font = `72px "${name.replace(/["\\]/g, "")}", ${generic}`;
    return ctx.measureText(sample).width !== base;
  });
}

/** Whether an installed font is monospaced: narrow and wide letters measure the same. */
export function isMonospace(name: string) {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return false;
  // a font without Latin letters falls back to serif, which is proportional: not monospaced
  ctx.font = `40px "${name.replace(/["\\]/g, "")}", serif`;
  return ctx.measureText("iiiiiiiiii").width === ctx.measureText("MMMMMMMMMM").width;
}

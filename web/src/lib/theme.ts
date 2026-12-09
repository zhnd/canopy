/**
 * The canvas color of each theme (`--canvas` in globals.css): the installed
 * app's title bar takes it, through `<meta name="theme-color">`.
 */
export const THEME_COLORS = { light: "#efeff1", dark: "#141415" } as const;

/** The theme setting (next-themes): the system's, or one fixed. */
export const THEMES = ["system", "light", "dark"] as const;
export type ThemeSetting = (typeof THEMES)[number];

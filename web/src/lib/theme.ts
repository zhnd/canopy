/** The theme setting (next-themes): the system's, or one fixed. */
export const THEMES = ["system", "light", "dark"] as const;
export type ThemeSetting = (typeof THEMES)[number];

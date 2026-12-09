import { useTheme } from "next-themes";
import { useEffect } from "react";

import { THEME_COLORS } from "@/lib/theme";

/**
 * Keep the installed app's title bar on the page's theme. The page starts with
 * one `theme-color` per system scheme (app/layout.tsx); once the settings fix
 * a theme, the system's scheme no longer says which applies, so both carry
 * the current theme's color.
 */
export function useThemeColor() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (resolvedTheme !== "light" && resolvedTheme !== "dark") return;
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      meta.content = THEME_COLORS[resolvedTheme];
    }
  }, [resolvedTheme]);
}

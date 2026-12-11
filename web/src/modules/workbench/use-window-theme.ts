import { getCurrentWindow } from "@tauri-apps/api/window";
import { useTheme } from "next-themes";
import { useEffect } from "react";

/**
 * Give the window the page's theme, so what the system draws (the window
 * buttons, scroll bars, menus and dialogs) matches it: the system's, or the
 * one the settings fix.
 */
export function useWindowTheme() {
  const { theme } = useTheme();
  useEffect(() => {
    void getCurrentWindow().setTheme(theme === "light" || theme === "dark" ? theme : null);
  }, [theme]);
}

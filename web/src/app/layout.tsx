import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { THEME_COLORS } from "@/lib/theme";
import { cn } from "@/lib/utils";

import "./globals.css";

// iA Writer typefaces (SIL OFL 1.1, see app/fonts/LICENSE-iA-Writer-fonts.md),
// bundled so the static export needs no network.
const quattro = localFont({
  src: [
    { path: "./fonts/iAWriterQuattroS-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/iAWriterQuattroS-Italic.woff2", weight: "400", style: "italic" },
    { path: "./fonts/iAWriterQuattroS-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-quattro",
  display: "swap",
});
const mono = localFont({
  src: [
    { path: "./fonts/iAWriterMonoS-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/iAWriterMonoS-Italic.woff2", weight: "400", style: "italic" },
    { path: "./fonts/iAWriterMonoS-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-ia-mono",
  display: "swap",
});
const duo = localFont({
  src: [
    { path: "./fonts/iAWriterDuoS-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/iAWriterDuoS-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-duo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Canopy",
  description: "Read what your agents changed, across every worktree",
};

// The installed window's title bar takes the canvas color (--canvas in globals.css).
// The theme follows the system unless the settings fix one (next-themes keeps it
// in localStorage and sets it before the page draws); the workbench then points
// both entries at that theme's color (modules/workbench/use-theme-color.ts).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning className={cn(quattro.variable, mono.variable, duo.variable)}>
      <body>
        {/* Installed app with the window controls overlay: the title bar area drags the
            window in every state, also before the workbench renders (see globals.css).
            First in the document, so the title bar's controls and overlays cut holes in it. */}
        <div className="window-drag-strip" aria-hidden />
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <TooltipProvider delayDuration={400}>{children}</TooltipProvider>
          <Toaster position="bottom-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}

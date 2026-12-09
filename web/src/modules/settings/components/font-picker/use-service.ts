import { useState } from "react";

import { fontFamilyValue, fontNames, isFontInstalled } from "@/lib/fonts";
import { usePreferences } from "@/lib/state/preferences";

import { type FontOption, slotConfig } from "../../constants";
import { useLocalFonts } from "../../local-fonts-store";
import type { FontPickerProps } from "./types";

export function useService({ slot }: FontPickerProps) {
  const cfg = slotConfig(slot);
  const font = usePreferences((s) => s[cfg.setting]);
  const [open, setOpen] = useState(false);
  const onOpenChange = (next: boolean) => {
    // the machine's fonts load without asking when the browser already allows it
    if (next) useLocalFonts.getState().check();
    setOpen(next);
  };

  const named: readonly FontOption[] = [...cfg.system, ...cfg.common];
  const label = font === "" ? cfg.bundled[0] : (named.find((o) => o.value === font)?.label ?? font);
  // a chosen name this machine does not have falls back to the default: say so
  const first = fontNames(font)[0] ?? "";
  const missing = first !== "" && !isFontInstalled(first);

  return {
    open,
    onOpenChange,
    close: () => setOpen(false),
    name: cfg.name,
    label,
    family: fontFamilyValue(font || cfg.bundled[0], cfg.generic),
    missing,
  };
}

"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

import { CodePreview } from "../code-preview";
import { FontPicker } from "../font-picker";
import { NumberStepper } from "../number-stepper";
import { ResetButton } from "../reset-button";
import { SettingRow } from "../setting-row";
import { SettingsSection } from "../settings-section";
import { useService } from "./use-service";

export function CodeFontSection() {
  const {
    size,
    sizeMin,
    sizeMax,
    lineHeight,
    lineHeights,
    ligatures,
    changed,
    reset,
    setSize,
    setLineHeight,
    setLigatures,
  } = useService();
  return (
    <SettingsSection title="代码" action={<ResetButton show={changed} onClick={reset} />}>
      <FontPicker slot="code" label="字体" description="代码、差异和 Markdown 里的代码；界面上的路径、提交号也用它" />
      <SettingRow label="字号">
        <NumberStepper value={size} min={sizeMin} max={sizeMax} unit="px" label="代码字号" onChange={setSize} />
      </SettingRow>
      <SettingRow label="行高" description="字号的倍数，按整像素取整">
        <Select value={lineHeight} onValueChange={setLineHeight}>
          <SelectTrigger aria-label="行高" className="w-36 text-[12.5px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="end">
            {lineHeights.map((h) => (
              <SelectItem key={h.value} value={h.value}>
                {h.label}
                <span className="text-[11px] text-muted-foreground tabular-nums">{h.px}px</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
      <SettingRow
        label="连字"
        description="把 => != >= 等符号组合画成一个字形，需要字体本身支持（如 Fira Code、JetBrains Mono）"
        htmlFor="setting-ligatures"
      >
        <Switch id="setting-ligatures" checked={ligatures} onCheckedChange={setLigatures} />
      </SettingRow>
      <CodePreview />
    </SettingsSection>
  );
}

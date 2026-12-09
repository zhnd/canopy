"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { FontPicker } from "../font-picker";
import { NumberStepper } from "../number-stepper";
import { ReadingPreview } from "../reading-preview";
import { ResetButton } from "../reset-button";
import { SettingRow } from "../setting-row";
import { SettingsSection } from "../settings-section";
import { useService } from "./use-service";

export function ReadingFontSection() {
  const { size, sizeMin, sizeMax, lineHeight, lineHeights, changed, reset, setSize, setLineHeight } = useService();
  return (
    <SettingsSection title="阅读" action={<ResetButton show={changed} onClick={reset} />}>
      <FontPicker slot="reading" label="字体" description="Markdown 预览的正文和标题；其中的代码用代码字体" />
      <SettingRow label="字号" description="标题、表格等按正文字号等比缩放">
        <NumberStepper value={size} min={sizeMin} max={sizeMax} unit="px" label="阅读字号" onChange={setSize} />
      </SettingRow>
      <SettingRow label="行高" description="字号的倍数">
        <Select value={lineHeight} onValueChange={setLineHeight}>
          <SelectTrigger aria-label="阅读行高" className="w-36 text-[12.5px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="end">
            {lineHeights.map((h) => (
              <SelectItem key={h.value} value={h.value}>
                {h.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
      <ReadingPreview />
    </SettingsSection>
  );
}

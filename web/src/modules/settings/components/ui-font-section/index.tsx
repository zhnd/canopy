"use client";

import { FontPicker } from "../font-picker";
import { ResetButton } from "../reset-button";
import { SettingsSection } from "../settings-section";
import { useService } from "./use-service";

export function UiFontSection() {
  const { changed, reset } = useService();
  return (
    <SettingsSection title="界面" action={<ResetButton show={changed} onClick={reset} />}>
      <FontPicker
        slot="ui"
        label="字体"
        description="列表、菜单、标题栏等界面文字。界面大小用浏览器缩放（⌘+ / ⌘−）调整"
      />
    </SettingsSection>
  );
}

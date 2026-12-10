"use client";

import { Segmented } from "@/components/segmented";
import { THEME_OPTIONS } from "../../constants";
import { SettingRow } from "../setting-row";
import { SettingsSection } from "../settings-section";
import { useService } from "./use-service";

export function AppearanceSection() {
  const { theme, onTheme, timeFormat, timeOptions, timeExample, onTimeFormat } = useService();
  return (
    <SettingsSection title="外观">
      <SettingRow label="主题" description="界面和代码高亮一起切换；跟随系统时随系统的浅色 / 深色模式变化">
        <Segmented label="主题" value={theme} options={THEME_OPTIONS} onChange={onTheme} />
      </SettingRow>
      <SettingRow label="时间显示" description={`提交、分支、追溯里的时间，如「${timeExample}」；悬停时显示另一种写法`}>
        <Segmented label="时间显示" value={timeFormat} options={timeOptions} onChange={onTimeFormat} />
      </SettingRow>
    </SettingsSection>
  );
}

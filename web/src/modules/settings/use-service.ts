import { useSettingsStore } from "./settings-store";

export function useService() {
  const open = useSettingsStore((s) => s.open);
  const setOpen = useSettingsStore((s) => s.setOpen);
  const section = useSettingsStore((s) => s.section);
  const setSection = useSettingsStore((s) => s.setSection);
  return { open, setOpen, section, setSection };
}

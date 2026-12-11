import { useTabStrip } from "@/lib/use-tab-strip";

import type { Props } from "./types";

export function useService({ tabs, active }: Props) {
  const strip = useTabStrip(active);
  const names = tabs.map((t) => t.path.split("/").pop()!);
  const dup = (name: string) => names.filter((n) => n === name).length > 1;
  return { strip, names, dup };
}

"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { REPO_SECTIONS, useRepoSection } from "../../use-repo-section";

/** Which category the repository tab shows; one at a time, so it gets the whole pane. */
export function SectionPicker() {
  const { section, setSection } = useRepoSection();
  return (
    <Select value={section} onValueChange={setSection}>
      <SelectTrigger
        size="sm"
        aria-label="仓库内容"
        className="-ml-1 h-7 gap-1 border-0 bg-transparent px-1.5 text-[12.5px] font-bold text-foreground shadow-none hover:bg-chrome-active dark:bg-transparent"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        {REPO_SECTIONS.map((s) => (
          <SelectItem key={s.value} value={s.value} className="text-[12.5px]">
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

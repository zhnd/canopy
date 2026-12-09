"use client";

import { ChevronDown } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { FontList } from "../font-list";
import { SettingRow } from "../setting-row";
import type { FontPickerProps } from "./types";
import { useService } from "./use-service";

/** A font setting: the current font, drawn in itself; a click opens the searchable list. */
export function FontPicker(props: FontPickerProps) {
  const { slot, label, description } = props;
  const { open, onOpenChange, close, name, label: current, family, missing } = useService(props);
  return (
    <SettingRow
      label={label}
      description={
        missing ? <span className="text-git-del">这台电脑上找不到这个字体，正在使用默认字体</span> : description
      }
    >
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={name}
            className="flex h-8 w-56 items-center justify-between gap-2 rounded-lg border border-input pr-2 pl-2.5 text-[13px] transition-colors hover:bg-muted/50"
          >
            <span className="min-w-0 truncate" style={{ fontFamily: family }}>
              {current}
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 p-0">
          <FontList slot={slot} onPicked={close} />
        </PopoverContent>
      </Popover>
    </SettingRow>
  );
}

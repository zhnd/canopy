import { fontFamilyValue } from "@/lib/fonts";

import { type FontSlot, slotConfig } from "../../constants";
import type { LocalFamily, LocalFontsStatus } from "../../local-fonts-store";
import type { FontRow } from "./types";

type BuildInput = {
  slot: FontSlot;
  query: string;
  status: LocalFontsStatus;
  families: LocalFamily[];
  /** Code fonts: list every installed family, not only the monospaced ones. */
  showAll: boolean;
  installed: (name: string) => boolean;
};

/** The list's rows: bundled, system, then installed (or common) fonts, filtered by the query. */
export function buildRows({ slot, query, status, families, showAll, installed }: BuildInput): FontRow[] {
  const cfg = slotConfig(slot);
  const q = query.trim().toLowerCase();
  const match = (...texts: (string | undefined)[]) => !q || texts.some((t) => t?.toLowerCase().includes(q));
  const rows: FontRow[] = [];
  const group = (label: string, items: FontRow[]) => {
    if (items.length > 0) rows.push({ kind: "heading", key: `h:${label}`, label }, ...items);
  };
  const font = (key: string, value: string, label: string, extra?: { note?: string; disabled?: boolean }): FontRow => ({
    kind: "font",
    key,
    value,
    label,
    family: fontFamilyValue(value || cfg.bundled[0], cfg.generic),
    ...extra,
  });

  group(
    "内置",
    cfg.bundled
      .filter((n) => match(n))
      .map((n) => font(`b:${n}`, n === cfg.bundled[0] ? "" : n, n, n === cfg.bundled[0] ? { note: "默认" } : {})),
  );
  group(
    "系统",
    cfg.system.filter((o) => match(o.value, o.label)).map((o) => font(`s:${o.value}`, o.value, o.label ?? o.value)),
  );

  if (status === "granted") {
    const monoOnly = cfg.monoOnly && !showAll;
    group(
      monoOnly ? "本机等宽字体" : "本机字体",
      families.filter((f) => (!monoOnly || f.mono) && match(f.name)).map((f) => font(`l:${f.name}`, f.name, f.name)),
    );
    if (cfg.monoOnly) {
      rows.push({
        kind: "action",
        key: "toggle-mono",
        action: "toggle-mono",
        label: showAll ? "只显示等宽字体" : "显示全部本机字体",
      });
    }
  } else {
    group(
      "常用",
      cfg.common
        .filter((o) => match(o.value, o.label))
        .map((o) => {
          const has = installed(o.value);
          return font(`c:${o.value}`, o.value, o.label ?? o.value, {
            disabled: !has,
            note: has ? undefined : "未安装",
          });
        }),
    );
    if (status === "unknown" || status === "prompt") {
      rows.push({ kind: "action", key: "load", action: "load", label: "列出本机所有字体…" });
    } else {
      rows.push({
        kind: "note",
        key: "status",
        label:
          status === "loading"
            ? "正在读取本机字体…"
            : status === "denied"
              ? "浏览器没有允许读取本机字体：可在地址栏左侧的网站设置里打开「字体」，或直接输入字体名"
              : "这个浏览器不能列出本机字体，可以直接输入字体名",
      });
    }
  }

  // a name typed that the list does not hold exactly: use it as is
  const typed = query.trim();
  const exact = rows.some((r) => r.kind === "font" && (r.label.toLowerCase() === q || r.value.toLowerCase() === q));
  if (typed && !exact) {
    rows.push({ kind: "action", key: "use-typed", action: "use-typed", value: typed, label: `使用「${typed}」` });
  }
  return rows;
}

/** Rows that can be chosen (moved to with ↑↓). */
export function isSelectable(row: FontRow) {
  return row.kind === "action" || (row.kind === "font" && !row.disabled);
}

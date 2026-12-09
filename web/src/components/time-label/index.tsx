"use client";

import type { TimeLabelProps } from "./types";
import { useService } from "./use-service";

/** A commit's or change's time, as the settings say ("3 天前", a date, or date and time); the other form on hover. */
export function TimeLabel(props: TimeLabelProps) {
  const { text, title, iso } = useService(props);
  return (
    <time dateTime={iso} title={title} className={props.className}>
      {text}
    </time>
  );
}

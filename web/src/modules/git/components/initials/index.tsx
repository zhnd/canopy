"use client";

import { avatarColor } from "../../libs";

export function Initials({ name }: { name: string }) {
  return (
    <span
      className="flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
      style={{ background: avatarColor(name) }}
      aria-hidden
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

"use client";

import { avatarColor } from "../../libs";

export function Initials({ name }: { name: string }) {
  return (
    <span
      className="flex size-7 shrink-0 items-center justify-center rounded-full text-[11.5px] font-semibold"
      style={{ color: avatarColor(name), background: `color-mix(in srgb, ${avatarColor(name)} 16%, transparent)` }}
      aria-hidden
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

"use client";

import { avatarColor } from "../../libs";

/** A round initial in a colour derived from the name (author avatars). */
export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-semibold"
      style={{
        color: avatarColor(name),
        background: `color-mix(in srgb, ${avatarColor(name)} 16%, transparent)`,
        width: size,
        height: size,
        fontSize: size * 0.4,
      }}
      aria-hidden
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

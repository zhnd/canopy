"use client";

/** A round initial in a colour derived from the name (author avatars). */
const HUES = ["#5b8def", "#7a6ff0", "#d0679d", "#e08a3c", "#3aa98b", "#4b9fc6"];

export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ background: HUES[h % HUES.length], width: size, height: size, fontSize: size * 0.4 }}
      aria-hidden
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

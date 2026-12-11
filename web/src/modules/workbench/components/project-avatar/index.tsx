import { avatarHue, avatarInitials } from "./libs";

/** Initials on a hue picked from the name, like JetBrains project icons. */
export function ProjectAvatar({ name }: { name: string }) {
  return (
    <span
      className="flex size-5 shrink-0 items-center justify-center rounded-[5px] text-[9.5px] font-semibold text-white"
      style={{ background: avatarHue(name) }}
      aria-hidden
    >
      {avatarInitials(name)}
    </span>
  );
}

import type { ActionRowProps } from "./types";

export function ActionRow({ onClick, disabled, title, children }: ActionRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="group flex h-9 items-center gap-3 rounded-lg px-2 text-left text-[14px] whitespace-nowrap transition-colors hover:bg-chrome-hover focus-visible:bg-chrome-hover focus-visible:outline-none disabled:opacity-60"
    >
      {children}
    </button>
  );
}

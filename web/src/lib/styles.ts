/**
 * Class strings shared by several modules, so the same control looks the same
 * everywhere (the shadcn primitives in `components/ui` are never edited).
 */

/**
 * A search or filter box: a quiet filled field, no outline until focused.
 * Goes on an `InputGroup`; add the height (`h-7` / `h-8`) where it is used.
 */
export const SEARCH_FIELD =
  "rounded-lg border-transparent bg-chrome-hover shadow-none focus-within:bg-background dark:bg-chrome-hover dark:focus-within:bg-background";

/** A small tinted mark beside a name (a ref, "分叉点", a count): no outline, a soft fill. */
export const CHIP = "flex min-w-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] leading-5";

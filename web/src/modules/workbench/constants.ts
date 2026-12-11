/** Toolbar widget: quiet until hovered (WebStorm main toolbar). */
export const WIDGET =
  "flex h-8 items-center gap-2 rounded-lg px-2.5 text-[13px] text-muted-foreground transition-colors hover:bg-chrome-hover hover:text-foreground data-[state=open]:bg-chrome-active data-[state=open]:text-foreground";

/** The views about git (changes, history): a plain folder, not a repository, has none of them. */
export const GIT_ROUTES: readonly string[] = ["/changes", "/git"];

import type { ReactNode } from "react";

export function WelcomeRow({ path, onClick, children }: { path: string; onClick: () => void; children?: ReactNode }) {
  const slash = path.lastIndexOf("/");
  return (
    <button
      type="button"
      onClick={onClick}
      title={path}
      className="group -mx-2 flex w-[calc(100%+1rem)] items-baseline gap-2.5 rounded-md px-2 py-1 text-left text-[14px] hover:bg-chrome-hover"
    >
      {children}
      <span className="shrink-0 group-hover:text-signal">{path.slice(slash + 1)}</span>
      {slash > 0 && (
        <span className="min-w-0 truncate font-mono text-[12.5px] text-muted-foreground">{path.slice(0, slash)}</span>
      )}
    </button>
  );
}

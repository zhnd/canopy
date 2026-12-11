"use client";

import Link from "next/link";

import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { UpdateButton } from "../update-button";
import { VIEWS } from "./constants";
import { useService } from "./use-service";

/**
 * The views, as links to their routes (Next.js prefetches them); switching
 * view replaces the history entry. The active view's icon hides or shows the
 * side bar instead (VS Code). The next version, once the app has it, sits
 * at the foot.
 */
export function ActivityBar() {
  const { pathname, changeCount, click } = useService();
  return (
    <nav aria-label="视图" className="flex w-12 shrink-0 flex-col items-center gap-1.5 pt-1 pb-2">
      {VIEWS.map(({ route, label, icon: Icon, keys }) => {
        const active = route === pathname;
        return (
          <Tooltip key={route}>
            <TooltipTrigger asChild>
              <Link
                href={route}
                replace
                scroll={false}
                aria-label={label}
                aria-current={active}
                onClick={(e) => click(e, active)}
                className={cn(
                  "relative flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-black/[0.045] hover:text-foreground dark:hover:bg-white/[0.06]",
                  active &&
                    "bg-surface-raised text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.08)] ring-1 ring-surface-raised-border hover:bg-surface-raised dark:hover:bg-surface-raised",
                )}
              >
                <Icon className="size-[18px] stroke-[1.6]" />
                {route === "/changes" && changeCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-git-mod px-1 text-center text-[10px] leading-4 font-medium text-white tabular-nums">
                    {changeCount > 99 ? "99+" : changeCount}
                  </span>
                )}
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right" className="flex items-center gap-2">
              {label}
              {keys && (
                <KbdGroup>
                  {keys.map((k) => (
                    <Kbd key={k}>{k}</Kbd>
                  ))}
                </KbdGroup>
              )}
            </TooltipContent>
          </Tooltip>
        );
      })}
      <div className="mt-auto">
        <UpdateButton />
      </div>
    </nav>
  );
}

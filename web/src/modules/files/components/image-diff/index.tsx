"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

import { Unviewable } from "../viewer-states";
import type { ImageSize, Props } from "./types";
import { useService } from "./use-service";

const MODES = [
  { value: "side", label: "并排" },
  { value: "swipe", label: "滑动" },
  { value: "onion", label: "叠加" },
] as const;

const SEGMENT =
  "h-6 rounded-md px-2.5 text-[12px] font-normal text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-surface-raised data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:shadow-[0_0_0_1px_var(--surface-raised-border),0_1px_2px_rgb(0_0_0/0.08)]";

const dims = (s: ImageSize | null) => (s ? `${s.w} × ${s.h}` : "…");

/**
 * A changed image, before (HEAD) and after (the worktree), as Kaleidoscope and
 * GitHub show them: side by side, swiped across (drag over the images), or one
 * over the other with the new one's opacity on a slider. An added or deleted
 * image shows alone.
 */
export function ImageDiff(props: Props) {
  const {
    oldUrl,
    newUrl,
    both,
    mode,
    setMode,
    split,
    opacity,
    setOpacity,
    oldSize,
    newSize,
    onOldLoad,
    onNewLoad,
    onError,
    broken,
    box,
    widthIn,
    newClip,
    swipe,
  } = useService(props);

  if (broken) return <Unviewable title="无法显示这张图片" detail="文件可能已损坏，或者超过了 50 MB 的预览上限" />;

  const oldImg = oldUrl && (
    // biome-ignore lint/performance/noImgElement: a file of the repository, not an optimizable asset
    <img src={oldUrl} alt="改动前" onLoad={onOldLoad} onError={onError} draggable={false} />
  );
  const newImg = newUrl && (
    // biome-ignore lint/performance/noImgElement: a file of the worktree, not an optimizable asset
    <img src={newUrl} alt="改动后" onLoad={onNewLoad} onError={onError} draggable={false} />
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-3 border-b px-4 text-[12px] text-muted-foreground tabular-nums">
        {both ? (
          <ToggleGroup
            type="single"
            size="sm"
            value={mode}
            onValueChange={setMode}
            aria-label="图片对比方式"
            className="h-7 gap-0 rounded-lg bg-chrome-active p-0.5"
          >
            {MODES.map((m) => (
              <ToggleGroupItem key={m.value} value={m.value} className={SEGMENT}>
                {m.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        ) : (
          <span>{newUrl ? "新增的图片" : "删除的图片"}</span>
        )}
        {both && mode === "onion" && (
          <label className="flex items-center gap-2">
            改动前
            <input
              type="range"
              min={0}
              max={100}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              aria-label="改动后的不透明度"
              className="w-36 accent-signal"
            />
            改动后
          </label>
        )}
        {both && mode === "swipe" && <span>在图上拖动，左边是改动前，右边是改动后</span>}
        <span className="ml-auto">
          {oldUrl && <span className="text-git-del">改动前 {dims(oldSize)}</span>}
          {both && <span className="px-1.5">→</span>}
          {newUrl && <span className="text-git-add">改动后 {dims(newSize)}</span>}
        </span>
      </div>
      <div className="checkerboard flex min-h-0 flex-1 overflow-auto p-6">
        {!both || mode === "side" ? (
          <div className="m-auto flex items-start gap-6">
            {[
              { img: oldImg, label: "改动前", tone: "border-git-del" },
              { img: newImg, label: "改动后", tone: "border-git-add" },
            ]
              .filter((s) => s.img)
              .map((s) => (
                <figure key={s.label} className="flex min-w-0 flex-col items-center gap-2">
                  <div
                    className={cn(
                      "border-2 [&>img]:max-h-[calc(100vh-16rem)] [&>img]:max-w-full [&>img]:object-contain",
                      s.tone,
                    )}
                  >
                    {s.img}
                  </div>
                  {both && <figcaption className="text-[11.5px] text-muted-foreground">{s.label}</figcaption>}
                </figure>
              ))}
          </div>
        ) : (
          <div
            className={cn(
              "relative m-auto grid touch-none select-none [&>*]:[grid-area:1/1] [&_img]:block [&_img]:w-full",
              mode === "swipe" && "cursor-ew-resize",
            )}
            style={{ width: box ? `min(100%, ${box.w}px)` : undefined }}
            {...(mode === "swipe" ? swipe : {})}
          >
            <div style={{ width: widthIn(oldSize) }}>{oldImg}</div>
            <div
              style={{
                width: widthIn(newSize),
                opacity: mode === "onion" ? opacity / 100 : 1,
                clipPath: mode === "swipe" ? newClip : undefined,
              }}
            >
              {newImg}
            </div>
            {mode === "swipe" && (
              <div aria-hidden className="pointer-events-none relative h-full" style={{ marginLeft: `${split}%` }}>
                <div className="absolute inset-y-0 -left-px w-0.5 bg-signal shadow-[0_0_0_1px_rgb(255_255_255/0.6)]" />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import { type PointerEvent, type SyntheticEvent, useState } from "react";

import { api } from "@/api";

import type { ImageDiffMode, ImageSize, Props } from "./types";

export function useService({ worktree, path, oldPath, hasOld, hasNew, version }: Props) {
  const oldUrl = hasOld ? api.rawUrl(worktree, oldPath ?? path, version, "HEAD") : null;
  const newUrl = hasNew ? api.rawUrl(worktree, path, version) : null;
  const [mode, setMode] = useState<ImageDiffMode>("side");
  // swipe: where the new image starts, from the left; onion skin: the new image's opacity
  const [split, setSplit] = useState(50);
  const [opacity, setOpacity] = useState(50);
  const [oldSize, setOldSize] = useState<ImageSize | null>(null);
  const [newSize, setNewSize] = useState<ImageSize | null>(null);
  const [broken, setBroken] = useState(false);
  const measure = (set: (s: ImageSize) => void) => (e: SyntheticEvent<HTMLImageElement>) =>
    set({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight });

  // the stacked modes draw both at one scale, in a box as large as the larger of them
  const box = oldSize && newSize ? { w: Math.max(oldSize.w, newSize.w), h: Math.max(oldSize.h, newSize.h) } : null;
  const widthIn = (s: ImageSize | null) => (box && s ? `${(s.w / box.w) * 100}%` : "100%");
  // swipe: the split is a share of the box; the new image's clip is a share of its own width
  const newClip = `inset(0 0 0 ${split * (box && newSize ? box.w / newSize.w : 1)}%)`;

  // swipe: press and drag anywhere on the images
  const [dragging, setDragging] = useState(false);
  const swipeTo = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setSplit(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
  };
  const swipe = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
      swipeTo(e);
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => dragging && swipeTo(e),
    onPointerUp: () => setDragging(false),
  };

  return {
    oldUrl,
    newUrl,
    both: !!oldUrl && !!newUrl,
    mode,
    setMode: (v: string) => v && setMode(v as ImageDiffMode),
    split,
    opacity,
    setOpacity,
    oldSize,
    newSize,
    onOldLoad: measure(setOldSize),
    onNewLoad: measure(setNewSize),
    onError: () => setBroken(true),
    broken,
    box,
    widthIn,
    newClip,
    swipe,
  };
}

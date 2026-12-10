export type Props = {
  /** The image before and after, as URLs; null for a side that does not exist (added, deleted). */
  oldUrl: string | null;
  newUrl: string | null;
};

export type ImageDiffMode = "side" | "swipe" | "onion";

export type ImageSize = { w: number; h: number };

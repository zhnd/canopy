export type FontSearchInputProps = {
  /** The committed query. */
  value: string;
  onQuery: (query: string) => void;
  /** ↑ ↓ Enter, with the text the box shows (it may be ahead of the committed query). */
  onKey: (key: "ArrowDown" | "ArrowUp" | "Enter", text: string) => void;
};

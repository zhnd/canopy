export function HighlightedPath({ path, positions }: { path: string; positions: number[] }) {
  const slash = path.lastIndexOf("/");
  const set = new Set(positions);
  const render = (from: number, to: number) => {
    const out = [];
    for (let i = from; i < to; i++) {
      out.push(
        set.has(i) ? (
          <span key={i} className="font-semibold text-signal">
            {path[i]}
          </span>
        ) : (
          path[i]
        ),
      );
    }
    return out;
  };
  return (
    <span className="flex min-w-0 flex-1 items-baseline gap-2">
      <span className="shrink-0">{render(slash + 1, path.length)}</span>
      {slash > 0 && (
        <span className="min-w-0 truncate font-mono text-[11.5px] text-muted-foreground">{render(0, slash)}</span>
      )}
    </span>
  );
}

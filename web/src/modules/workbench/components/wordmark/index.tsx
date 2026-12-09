/** A small canopy: three overlapping leaves. */
export function Wordmark() {
  return (
    <div className="mr-3 flex items-center gap-2">
      <svg viewBox="0 0 20 20" className="size-[18px] text-foreground" aria-hidden>
        <circle cx="7" cy="11" r="5" fill="currentColor" opacity="0.35" />
        <circle cx="13" cy="11" r="5" fill="currentColor" opacity="0.55" />
        <circle cx="10" cy="7" r="5" fill="currentColor" />
      </svg>
      <span className="font-heading text-[15px] font-bold tracking-tight">Canopy</span>
    </div>
  );
}

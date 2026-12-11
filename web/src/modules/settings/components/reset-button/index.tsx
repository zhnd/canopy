/** "恢复默认" beside a section title; shown only while something differs from the defaults. */
export function ResetButton({ show, onClick }: { show: boolean; onClick: () => void }) {
  if (!show) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
    >
      恢复默认
    </button>
  );
}

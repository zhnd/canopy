"use client";

export function MoreButton({ left, onClick }: { left: number; onClick: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="w-full px-2 py-1.5 text-left text-xs text-muted-foreground hover:text-foreground"
      >
        还有 {left.toLocaleString()} 个，继续显示
      </button>
    </li>
  );
}

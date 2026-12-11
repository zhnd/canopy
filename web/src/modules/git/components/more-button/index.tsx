"use client";

export function MoreButton({ left, onClick }: { left: number; onClick: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex h-[30px] w-full items-center rounded-lg px-2 text-left text-[13px] text-muted-foreground hover:bg-chrome-hover hover:text-foreground"
      >
        显示更多 · 还有 {left.toLocaleString()} 个
      </button>
    </li>
  );
}

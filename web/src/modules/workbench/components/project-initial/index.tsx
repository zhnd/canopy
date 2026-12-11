export function ProjectInitial({ name }: { name: string }) {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center rounded-[4px] bg-foreground/[0.08] text-[9.5px] font-semibold">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

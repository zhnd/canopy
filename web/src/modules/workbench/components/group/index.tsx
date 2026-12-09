import type { GroupProps } from "./types";

export function Group({ title, children }: GroupProps) {
  return (
    <section className="mt-10">
      <h2 className="mb-1.5 px-2 text-[12.5px] font-medium text-muted-foreground">{title}</h2>
      <div className="flex flex-col">{children}</div>
    </section>
  );
}

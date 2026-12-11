import type { ReactNode } from "react";

export function WelcomeSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-11">
      <h2 className="mb-2 text-[13px] font-semibold text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

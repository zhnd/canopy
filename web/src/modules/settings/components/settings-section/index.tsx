import type { ReactNode } from "react";

/** A section's title (and an action beside it) over its rows, separated by thin lines. */
export function SettingsSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex items-baseline gap-3">
        <h2 className="font-heading text-[15px] font-semibold">{title}</h2>
        {action}
      </div>
      <div className="divide-y">{children}</div>
    </section>
  );
}

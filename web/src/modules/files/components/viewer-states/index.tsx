import { FileWarning } from "lucide-react";

import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

export function Loading() {
  return (
    <div className="space-y-2.5 p-5" role="status" aria-label="加载中">
      {[72, 48, 64, 30, 56, 80, 40].map((w, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed placeholder list
        <Skeleton key={i} className="h-3" style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

export function Unviewable({ title, detail }: { title: string; detail?: string }) {
  return (
    <Empty className="border-0">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FileWarning />
        </EmptyMedia>
        <EmptyTitle className="text-sm">{title}</EmptyTitle>
        {detail && <EmptyDescription className="text-xs">{detail}</EmptyDescription>}
      </EmptyHeader>
    </Empty>
  );
}

import type { ChangeKind } from "@/api";

import type { Tab } from "../../editor-store";

export type Props = {
  tabs: Tab[];
  active: string | null;
  changed: Map<string, ChangeKind>;
  onSelect: (path: string) => void;
  onPin: (path: string) => void;
  onClose: (path: string) => void;
  onCloseOthers: (path: string) => void;
  onCloseAll: () => void;
};

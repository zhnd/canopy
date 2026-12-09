import type { ReactNode } from "react";

import type { PreviewKind } from "../../libs";

export type Props = {
  worktree: string;
  path: string;
  kind: PreviewKind;
  /** The editor's "preview / source / changes" switch. */
  modeSwitch?: ReactNode;
};

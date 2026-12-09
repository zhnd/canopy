import { useState } from "react";
import { toast } from "sonner";

import { diffStats, messageBody } from "../../libs";
import type { Props } from "./types";

export function useService({ c }: Props) {
  const [copied, setCopied] = useState(false);
  // a stash is a commit whose parents are (base, index[, untracked])
  const stash = c.parents.length >= 2 && /^(WIP on|On) [^:]+: /.test(c.subject);
  const body = messageBody(c.message);
  const { add, del } = diffStats(c.files);
  const copy = () => {
    navigator.clipboard.writeText(c.sha);
    setCopied(true);
    toast.success("已复制提交号", { description: c.sha });
    setTimeout(() => setCopied(false), 1500);
  };
  return { copied, stash, body, add, del, copy };
}

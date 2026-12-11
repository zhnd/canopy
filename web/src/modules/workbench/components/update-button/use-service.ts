import { useState } from "react";
import { toast } from "sonner";

import { api } from "@/api";

import { useUpdate } from "../../update-store";

export function useService() {
  const update = useUpdate((s) => s.update);
  const [restarting, setRestarting] = useState(false);
  const restart = () => {
    setRestarting(true);
    api.restartToUpdate().catch((e: unknown) => {
      setRestarting(false);
      toast.error("更新失败", { description: e instanceof Error ? e.message : String(e) });
    });
  };
  return { update, restarting, restart };
}

import { useConnection } from "../../connection-store";

export function useService() {
  const live = useConnection((s) => s.live);
  return { live };
}

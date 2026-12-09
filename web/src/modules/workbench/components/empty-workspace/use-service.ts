import { useAddProject } from "../../hooks/use-add-project";
import type { EmptyWorkspaceProps } from "./types";

export function useService({ onProject }: EmptyWorkspaceProps) {
  const adder = useAddProject((p) => onProject(p.id));
  return { adder };
}

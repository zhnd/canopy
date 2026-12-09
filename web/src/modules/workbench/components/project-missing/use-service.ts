import { useGoTo } from "../../navigation";
import { useProjects } from "../../projects-store";
import type { ProjectMissingProps } from "./types";

export function useService({ project }: ProjectMissingProps) {
  const removeProject = useProjects((s) => s.remove);
  const goTo = useGoTo();
  const remove = () => {
    removeProject(project.path);
    goTo(null);
  };
  return { remove };
}

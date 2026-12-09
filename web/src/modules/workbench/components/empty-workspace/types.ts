import type { Project } from "@/api";

export type EmptyWorkspaceProps = {
  projects: Project[] | undefined;
  onProject: (id: string) => void;
};

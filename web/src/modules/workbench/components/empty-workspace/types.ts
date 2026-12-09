import type { ProjectEntry } from "../../projects-store";

export type EmptyWorkspaceProps = {
  projects: ProjectEntry[] | undefined;
  onProject: (id: string) => void;
};

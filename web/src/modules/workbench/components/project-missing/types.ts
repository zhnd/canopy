import type { ProjectEntry } from "../../projects-store";

export type ProjectMissingProps = {
  /** The project this tab shows, which the server could not find. */
  project: ProjectEntry;
};

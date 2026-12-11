import type { ProjectEntry } from "../../projects-store";

export type ProjectMissingProps = {
  /** The project this window shows, which the app could not find. */
  project: ProjectEntry;
};

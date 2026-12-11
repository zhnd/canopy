export type ProjectTab = {
  id: string;
  name: string;
  path: string;
  /** Why the app could not open the project (folder gone, not a repository), or null. */
  error: string | null;
};

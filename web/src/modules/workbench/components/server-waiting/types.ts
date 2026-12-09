export type ServerWaitingProps = {
  /** Why the server refused the project list; null while it is only unreachable (still retrying). */
  error: string | null;
};

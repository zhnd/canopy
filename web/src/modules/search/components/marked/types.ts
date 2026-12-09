export type MarkedProps = { text: string; ranges: [number, number][] };

/** A piece of the shown line: plain text, or a highlight keyed by its start. */
export type MarkedPart = string | { key: number; text: string };

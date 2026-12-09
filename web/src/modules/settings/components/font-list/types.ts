import type { FontSlot } from "../../constants";

export type FontRow =
  | { kind: "heading"; key: string; label: string }
  | {
      kind: "font";
      key: string;
      /** What the setting stores: "" for the default. */
      value: string;
      label: string;
      /** The CSS font-family the name is drawn in. */
      family: string;
      note?: string;
      disabled?: boolean;
    }
  | { kind: "action"; key: string; action: "load" | "toggle-mono" | "use-typed"; label: string; value?: string }
  | { kind: "note"; key: string; label: string };

export type FontListProps = {
  slot: FontSlot;
  /** A font was chosen: close the list. */
  onPicked: () => void;
};

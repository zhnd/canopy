export type NumberStepperProps = {
  value: number;
  min: number;
  max: number;
  /** Shown after the number, e.g. "px". */
  unit?: string;
  label: string;
  onChange: (value: number) => void;
};

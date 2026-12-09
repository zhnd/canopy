import { Minus, Plus } from "lucide-react";

import type { NumberStepperProps } from "./types";

const BUTTON =
  "flex size-8 items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40";

/** − value + : a small whole number such as a font size. */
export function NumberStepper({ value, min, max, unit, label, onChange }: NumberStepperProps) {
  return (
    <fieldset aria-label={label} className="m-0 flex h-8 min-w-0 items-center rounded-lg border border-input p-0">
      <button
        type="button"
        aria-label={`减小${label}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        className={BUTTON}
      >
        <Minus className="size-3.5" />
      </button>
      <span className="min-w-12 text-center text-[12.5px] tabular-nums" aria-live="polite">
        {value}
        {unit && <span className="text-muted-foreground">{unit}</span>}
      </span>
      <button
        type="button"
        aria-label={`增大${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className={BUTTON}
      >
        <Plus className="size-3.5" />
      </button>
    </fieldset>
  );
}

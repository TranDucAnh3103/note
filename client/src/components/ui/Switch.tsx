import * as React from "react";
import { cn } from "@/lib/utils";

interface SwitchProps {
  id?: string;
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  (
    {
      id,
      checked = false,
      onCheckedChange,
      disabled,
      className,
      "aria-label": ariaLabel,
    },
    ref,
  ) => (
    <button
      ref={ref}
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onCheckedChange?.(!checked)}
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ease-[cubic-bezier(0.4,0,0.2,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)] focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
        checked
          ? "bg-[var(--animal-success)] shadow-[inset_0_2px_4px_rgba(90,158,30,0.28)]"
          : "bg-[var(--animal-bg-secondary)] border border-[var(--animal-border)] shadow-[inset_0_2px_4px_rgba(114,93,66,0.16)]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-1/2 -translate-y-1/2 h-5 w-5 rounded-full bg-[#fffbe7] dark:bg-[#f4ebd9] border-[2.5px] transition-transform duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]",
          checked
            ? "translate-x-[23px] border-[var(--animal-success-active)]"
            : "translate-x-[3px] border-[var(--animal-border-hover)]",
        )}
      />
    </button>
  ),
);
Switch.displayName = "Switch";

export { Switch };

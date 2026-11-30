import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  shadow?: boolean;
  status?: "error" | "warning";
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, shadow = false, status, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 sm:h-10 w-full rounded-full border-2 border-[var(--animal-border)] bg-[var(--animal-bg-input)] px-4 py-2 text-base sm:text-sm font-medium text-[var(--animal-text)] transition-[border-color,box-shadow,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] file:border-0 file:bg-transparent file:text-sm file:font-semibold placeholder:font-normal placeholder:text-[var(--animal-text-secondary)] hover:border-[var(--animal-border-hover)] focus-visible:outline-none focus-visible:border-[var(--animal-focus-yellow)] focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)]/40 disabled:cursor-not-allowed disabled:bg-[var(--animal-bg-disabled)] disabled:opacity-60",
          shadow && "shadow-[0_3px_0_0_var(--animal-shadow-input)]",
          status === "error" &&
            "border-[var(--animal-error)] focus-visible:border-[var(--animal-error)] focus-visible:ring-[var(--animal-error)]/30",
          status === "warning" &&
            "border-[var(--animal-warning)] focus-visible:border-[var(--animal-warning)] focus-visible:ring-[var(--animal-warning)]/30",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };

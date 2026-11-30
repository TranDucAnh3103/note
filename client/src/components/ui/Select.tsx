import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, wrapperClassName, children, ...props }, ref) => {
    return (
      <div className={cn("relative w-full", wrapperClassName)}>
        <select
          ref={ref}
          className={cn(
            "flex h-11 sm:h-10 w-full appearance-none rounded-full border-2 border-[var(--animal-border)] bg-[var(--animal-bg-input)] pl-4 pr-10 py-2 text-base sm:text-sm font-medium text-[var(--animal-text)] transition-[border-color,box-shadow,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--animal-border-hover)] focus-visible:outline-none focus-visible:border-[var(--animal-focus-yellow)] focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)]/40 disabled:cursor-not-allowed disabled:bg-[var(--animal-bg-disabled)] disabled:opacity-60",
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--animal-text-muted)]"
        />
      </div>
    );
  },
);
Select.displayName = "Select";

export { Select };

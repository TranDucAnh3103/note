import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  status?: "error" | "warning";
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, status, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[96px] w-full rounded-[18px] border-2 border-[var(--animal-border)] bg-[var(--animal-bg-input)] px-4 py-3 text-base sm:text-sm font-medium text-[var(--animal-text)] transition-[border-color,box-shadow,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] placeholder:font-normal placeholder:text-[var(--animal-text-secondary)] hover:border-[var(--animal-border-hover)] focus-visible:outline-none focus-visible:border-[var(--animal-focus-yellow)] focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)]/40 disabled:cursor-not-allowed disabled:bg-[var(--animal-bg-disabled)] disabled:opacity-60",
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
Textarea.displayName = "Textarea";

export { Textarea };

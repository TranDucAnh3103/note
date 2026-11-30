import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors duration-200 ease-[cubic-bezier(0.4,0,0.2,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] focus-visible:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-[var(--animal-primary)] text-white hover:bg-[var(--animal-primary-hover)]",
        secondary:
          "border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)] text-[var(--animal-text)] hover:bg-[var(--animal-border-subtle)]",
        soft:
          "border-transparent bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]",
        destructive:
          "border-transparent bg-[var(--animal-error)] text-white hover:bg-[var(--animal-error-active)]",
        success:
          "border-transparent bg-[var(--animal-success)]/15 text-[var(--animal-success-active)] dark:text-[var(--animal-success)]",
        warning:
          "border-transparent bg-[var(--animal-warning)]/20 text-[var(--animal-text)]",
        outline:
          "border-[var(--animal-border)] text-[var(--animal-text-body)] bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  onRemove?: () => void;
}

function Badge({
  className,
  variant,
  onRemove,
  children,
  ...props
}: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props}>
      {children}
      {onRemove && (
        <button
          type="button"
          aria-label="Xóa thẻ"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="ml-1.5 -mr-1 inline-flex h-4 w-4 items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

export { Badge, badgeVariants };

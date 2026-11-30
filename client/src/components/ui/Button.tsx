import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-full text-sm font-semibold tracking-[0.02em] select-none transition-all duration-200 ease-[cubic-bezier(0.4,0,0.2,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--animal-primary)] text-white shadow-[0_4px_0_0_var(--animal-shadow-btn)] hover:bg-[var(--animal-primary-hover)] hover:-translate-y-[1px] hover:shadow-[0_5px_0_0_var(--animal-shadow-btn)] active:bg-[var(--animal-primary-active)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--animal-shadow-btn)]",
        destructive:
          "bg-[var(--animal-error)] text-white shadow-[0_4px_0_0_var(--animal-shadow-btn-danger)] hover:bg-[#eb6d6d] hover:-translate-y-[1px] hover:shadow-[0_5px_0_0_var(--animal-shadow-btn-danger)] active:bg-[var(--animal-error-active)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--animal-shadow-btn-danger)]",
        outline:
          "border-2 border-[var(--animal-border)] bg-[var(--animal-bg-content)] text-[var(--animal-text)] shadow-[var(--animal-shadow-sm)] hover:border-[var(--animal-border-hover)] hover:bg-[var(--animal-bg-secondary)] hover:-translate-y-[1px] active:translate-y-0",
        secondary:
          "bg-[var(--animal-bg-secondary)] text-[var(--animal-text)] shadow-[var(--animal-shadow-sm)] hover:bg-[var(--animal-border-subtle)] hover:-translate-y-[1px] active:translate-y-0",
        ghost:
          "text-[var(--animal-text-body)] hover:bg-[var(--animal-bg-secondary)] hover:text-[var(--animal-text)]",
        link: "text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 sm:h-10 px-5 py-2",
        sm: "h-9 px-3.5 text-xs sm:text-sm",
        lg: "h-12 px-7 text-base",
        icon: "h-11 w-11 sm:h-10 sm:w-10",
        "icon-sm": "h-9 w-9 sm:h-8 sm:w-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };

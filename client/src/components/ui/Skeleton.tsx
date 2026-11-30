import { cn } from "@/lib/utils";

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "rect" | "circle" | "card";
  active?: boolean;
}

export function Skeleton({
  className,
  variant = "rect",
  active = true,
  ...props
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "bg-[var(--animal-bg-secondary)]",
        active && "animal-shimmer-bar",
        variant === "text" && "h-4 rounded-[12px]",
        variant === "rect" && "rounded-[18px]",
        variant === "card" &&
          "rounded-[20px] border-[1.5px] border-[var(--animal-border-subtle)]",
        variant === "circle" && "rounded-full",
        className,
      )}
      {...props}
    />
  );
}

export default Skeleton;

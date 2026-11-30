import { AlertCircle, FileQuestion, SearchX, ShieldAlert } from "lucide-react";
import { Button } from "./Button";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: "alert" | "file" | "search" | "shield";
  title: string;
  description?: string;
  bordered?: boolean;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

export default function EmptyState({
  icon = "file",
  title,
  description,
  bordered = true,
  action,
  className,
}: EmptyStateProps) {
  const Icon =
    icon === "alert"
      ? AlertCircle
      : icon === "search"
        ? SearchX
        : icon === "shield"
          ? ShieldAlert
          : FileQuestion;

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-12 px-5 text-center rounded-[20px]",
        bordered &&
          "border-2 border-dashed border-[var(--animal-border)] bg-card/70",
        className,
      )}
    >
      <div className="rounded-full bg-[var(--animal-primary-bg)] p-4 mb-4 border border-[var(--animal-primary)]/20">
        <Icon className="h-8 w-8 text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]" />
      </div>
      <h3 className="text-lg font-bold text-[var(--animal-text)] mb-1.5">
        {title}
      </h3>
      {description && (
        <p className="text-sm text-[var(--animal-text-muted)] max-w-sm mb-5">
          {description}
        </p>
      )}
      {action && (
        <Button onClick={action.onClick} variant="default">
          {action.label}
        </Button>
      )}
    </div>
  );
}

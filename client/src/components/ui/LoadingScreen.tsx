import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingScreenProps {
  className?: string;
  text?: string;
}

export default function LoadingScreen({
  className,
  text = "Đang tải...",
}: LoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center min-h-[50vh] gap-3",
        className,
      )}
    >
      <div className="rounded-full bg-[var(--animal-primary-bg)] p-3.5 border border-[var(--animal-primary)]/20">
        <Loader2 className="h-7 w-7 animate-spin text-[var(--animal-primary)]" />
      </div>
      <p className="text-sm font-semibold text-[var(--animal-text-muted)]">
        {text}
      </p>
    </div>
  );
}

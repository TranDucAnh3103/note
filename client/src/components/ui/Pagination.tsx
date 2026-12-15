import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface PaginationProps {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  totalLabel?: string;
  className?: string;
}

const buildPageItems = (current: number, totalPages: number): (number | "dots")[] => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const items: (number | "dots")[] = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(totalPages - 1, current + 1);

  if (left > 2) items.push("dots");
  for (let i = left; i <= right; i++) items.push(i);
  if (right < totalPages - 1) items.push("dots");
  items.push(totalPages);

  return items;
};

export function Pagination({
  total,
  page,
  pageSize,
  onPageChange,
  totalLabel,
  className,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  const pageItems = buildPageItems(page, totalPages);

  return (
    <nav
      aria-label="Phân trang"
      className={cn(
        "flex flex-nowrap items-center justify-between gap-2 pt-4",
        className,
      )}
    >
      <p className="min-w-0 truncate text-xs sm:text-sm font-medium text-[var(--animal-text-muted)] tabular-nums">
        {totalLabel || `Trang ${page} / ${totalPages} • ${total} mục`}
      </p>

      <div className="flex flex-nowrap items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Trang trước"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-[var(--animal-border)] bg-card text-[var(--animal-text)] transition-colors hover:bg-[var(--animal-primary-bg)] hover:border-[var(--animal-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {pageItems.map((item, idx) =>
          item === "dots" ? (
            <span
              key={`dots-${idx}`}
              className="px-1.5 text-sm font-semibold text-[var(--animal-text-secondary)] select-none"
            >
              ···
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === page ? "page" : undefined}
              className={cn(
                "inline-flex h-9 min-w-[36px] px-2 items-center justify-center rounded-full text-sm font-bold tabular-nums transition-[background-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                item === page
                  ? "bg-[var(--animal-primary)] text-white shadow-[var(--animal-shadow-sm)]"
                  : "text-[var(--animal-text-body)] hover:bg-[var(--animal-primary-bg)] hover:text-[var(--animal-primary-active)] dark:hover:text-[var(--animal-primary)]",
              )}
            >
              {item}
            </button>
          ),
        )}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label="Trang sau"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-[var(--animal-border)] bg-card text-[var(--animal-text)] transition-colors hover:bg-[var(--animal-primary-bg)] hover:border-[var(--animal-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}

export default Pagination;

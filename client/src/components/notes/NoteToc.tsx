import { ListTree } from "lucide-react";
import type { TocItem } from "@/utils/markdown";
import { cn } from "@/lib/utils";

interface NoteTocProps {
  items: TocItem[];
  onSelect?: (id: string) => void;
  className?: string;
}

export default function NoteToc({ items, onSelect, className }: NoteTocProps) {
  if (items.length === 0) return null;

  const handleScrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    onSelect?.(id);
  };

  return (
    <nav
      aria-label="Mục lục ghi chú"
      className={cn(
        "rounded-[20px] border-[1.5px] border-[var(--animal-border-subtle)] bg-card p-4 space-y-2.5",
        className,
      )}
    >
      <div className="flex items-center gap-2 font-extrabold text-xs text-[var(--animal-text)]">
        <ListTree className="h-4 w-4 text-[var(--animal-primary)] shrink-0" />
        <span>Mục lục ({items.length})</span>
      </div>
      <ul className="space-y-1 max-h-[60vh] overflow-y-auto overscroll-contain pr-1">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => handleScrollTo(item.id)}
              className={cn(
                "w-full text-left rounded-[10px] px-2.5 py-1.5 text-xs font-semibold text-[var(--animal-text-body)] hover:bg-[var(--animal-bg-secondary)] hover:text-[var(--animal-text)] transition-colors truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                item.level === 2 && "pl-5",
                item.level === 3 && "pl-8 text-[11px]",
              )}
            >
              {item.text}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

import { LayoutGrid, List, Rows3, Table2 } from "lucide-react";
import type { NoteViewMode } from "@/types";
import { cn } from "@/lib/utils";

interface ViewModeSwitcherProps {
  value: NoteViewMode;
  onChange: (mode: NoteViewMode) => void;
}

const VIEW_MODES: Array<{
  id: NoteViewMode;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { id: "grid", label: "Lưới", icon: LayoutGrid },
  { id: "comfortable", label: "Chi tiết", icon: Rows3 },
  { id: "compact", label: "Nhỏ gọn", icon: List },
  { id: "table", label: "Bảng", icon: Table2 },
];

export default function ViewModeSwitcher({
  value,
  onChange,
}: ViewModeSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Chế độ hiển thị danh sách"
      className="inline-flex items-center rounded-full border-[1.5px] border-[var(--animal-border-subtle)] bg-card p-0.5"
    >
      {VIEW_MODES.map((item) => {
        const active = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            aria-label={`Chế độ xem ${item.label}`}
            aria-pressed={active}
            title={item.label}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
              active
                ? "bg-[var(--animal-primary)] text-white shadow-[var(--animal-shadow-sm)]"
                : "text-[var(--animal-text-body)] hover:text-[var(--animal-text)]",
            )}
          >
            <item.icon className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden lg:inline">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

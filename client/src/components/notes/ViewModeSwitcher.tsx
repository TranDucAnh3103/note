import { LayoutGrid, List, Rows3, Table2 } from "lucide-react";
import { DonutMenu, type DonutMenuItem } from "@/components/ui";
import type { NoteViewMode } from "@/types";

interface ViewModeSwitcherProps {
  value: NoteViewMode;
  onChange: (mode: NoteViewMode) => void;
}

const VIEW_MODES: Array<{
  id: NoteViewMode;
  label: string;
  shortLabel: string;
  icon: typeof LayoutGrid;
}> = [
  { id: "grid", label: "Xem dạng Lưới", shortLabel: "Lưới", icon: LayoutGrid },
  {
    id: "comfortable",
    label: "Xem Chi tiết",
    shortLabel: "Chi tiết",
    icon: Rows3,
  },
  { id: "compact", label: "Xem Nhỏ gọn", shortLabel: "Nhỏ gọn", icon: List },
  { id: "table", label: "Xem dạng Bảng", shortLabel: "Bảng", icon: Table2 },
];

export default function ViewModeSwitcher({
  value,
  onChange,
}: ViewModeSwitcherProps) {
  const current = VIEW_MODES.find((m) => m.id === value) || VIEW_MODES[0];

  const items: DonutMenuItem[] = VIEW_MODES.map((mode) => ({
    id: mode.id,
    label: mode.label,
    shortLabel: mode.shortLabel,
    icon: mode.icon,
    active: mode.id === value,
    onSelect: () => onChange(mode.id),
  }));

  return (
    <DonutMenu
      items={items}
      title="Kiểu xem"
      triggerIcon={current.icon}
      triggerLabel={current.shortLabel}
      ariaLabel={`Chế độ hiển thị (${current.shortLabel}) — nhấn giữ hoặc rê chuột để đổi`}
      triggerVariant="outline"
      triggerSize="sm"
      triggerClassName="px-2.5 sm:px-3"
    />
  );
}

import {
  ArrowDownAZ,
  ArrowUpDown,
  ArrowUpZA,
  Clock,
  History,
  RefreshCw,
} from "lucide-react";
import { DonutMenu, type DonutMenuItem } from "@/components/ui";
import { SORT_OPTIONS } from "@/constants";
import { useSearchStore } from "@/store";

const getSortIcon = (value: string, order: string) => {
  if (value === "createdAt" && order === "desc") return Clock;
  if (value === "createdAt" && order === "asc") return History;
  if (value === "updatedAt") return RefreshCw;
  if (value === "title" && order === "asc") return ArrowDownAZ;
  if (value === "title" && order === "desc") return ArrowUpZA;
  return ArrowUpDown;
};

export default function SortDonutMenu() {
  const { selectedSort, setSelectedSort } = useSearchStore();

  const items: DonutMenuItem[] = SORT_OPTIONS.map((option) => ({
    id: `${option.value}-${option.order}`,
    label: option.label,
    shortLabel: option.label,
    icon: getSortIcon(option.value, option.order),
    active:
      selectedSort.value === option.value &&
      selectedSort.order === option.order,
    onSelect: () => setSelectedSort(option),
  }));

  return (
    <DonutMenu
      items={items}
      title="Sắp xếp"
      triggerIcon={ArrowUpDown}
      triggerLabel={selectedSort.label}
      ariaLabel={`Sắp xếp (${selectedSort.label}) — nhấn giữ hoặc rê chuột để chọn`}
      triggerVariant="outline"
      triggerSize="sm"
      triggerClassName="px-2.5 sm:px-3"
    />
  );
}

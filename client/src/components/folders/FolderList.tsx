import { Plus } from "lucide-react";
import { Folder } from "@/types";
import FolderItem from "./FolderItem";
import { Button, Skeleton } from "@/components/ui";
import { useFolderModalStore } from "@/store";
import { useI18n } from "@/hooks";

interface FolderListProps {
  folders: Folder[];
  isLoading?: boolean;
}

export default function FolderList({ folders, isLoading }: FolderListProps) {
  const { openCreateModal } = useFolderModalStore();
  const { t } = useI18n();

  if (isLoading) {
    return (
      <div className="space-y-2 px-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} variant="text" className="h-10 rounded-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-1.5 px-3">
      <div className="flex items-center justify-between px-3 py-1.5">
        <span className="text-xs font-bold text-[var(--animal-text-muted)] uppercase tracking-wider">
          {t("app.folders")}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Tạo thư mục mới"
          onClick={openCreateModal}
          className="h-7 w-7"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-1">
        {folders.map((folder) => (
          <FolderItem key={folder._id} folder={folder} />
        ))}
      </div>

      {folders.length === 0 && (
        <p className="text-sm text-[var(--animal-text-muted)] text-center py-4">
          Chưa có thư mục nào
        </p>
      )}
    </div>
  );
}

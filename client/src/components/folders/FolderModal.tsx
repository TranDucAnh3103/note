import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/Dialog";
import { Button, Input, Label } from "@/components/ui";
import { useFolderModalStore } from "@/store";
import { useCreateFolder, useUpdateFolder } from "@/hooks";
import { FOLDER_COLORS, FOLDER_ICONS } from "@/constants";
import { cn } from "@/lib/utils";
import {
  Folder as FolderIcon,
  Briefcase,
  User,
  Lightbulb,
  FolderKanban,
  GraduationCap,
  Star,
  Heart,
  Bookmark,
  Code,
  Music,
  Image,
  FileText,
  Calendar,
  Home,
} from "lucide-react";

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  folder: FolderIcon,
  briefcase: Briefcase,
  user: User,
  lightbulb: Lightbulb,
  "folder-kanban": FolderKanban,
  "graduation-cap": GraduationCap,
  star: Star,
  heart: Heart,
  bookmark: Bookmark,
  code: Code,
  music: Music,
  image: Image,
  "file-text": FileText,
  calendar: Calendar,
  home: Home,
};

export default function FolderModal() {
  const {
    isOpen,
    mode,
    folderId,
    folderName,
    folderColor,
    folderIcon,
    closeModal,
  } = useFolderModalStore();
  const createFolder = useCreateFolder();
  const updateFolder = useUpdateFolder();

  const [name, setName] = useState("");
  const [color, setColor] = useState("#19c8b9");
  const [icon, setIcon] = useState("folder");

  useEffect(() => {
    if (isOpen) {
      setName(folderName);
      setColor(folderColor);
      setIcon(folderIcon);
    }
  }, [isOpen, folderName, folderColor, folderIcon]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      if (mode === "edit" && folderId) {
        await updateFolder.mutateAsync({
          id: folderId,
          data: { name: name.trim(), color, icon },
        });
      } else {
        await createFolder.mutateAsync({ name: name.trim(), color, icon });
      }
      closeModal();
    } catch {
      // Handled by mutation toast
    }
  };

  const isSubmitting = createFolder.isPending || updateFolder.isPending;

  return (
    <Dialog open={isOpen} onOpenChange={closeModal}>
      <DialogContent
        className="sm:max-w-[420px]"
        style={{
          borderTopColor: color,
          borderTopWidth: 5,
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {mode === "edit" ? "Chỉnh sửa thư mục" : "Tạo thư mục mới"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="folder-name" className="mb-2 block">
              Tên thư mục
            </Label>
            <Input
              id="folder-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nhập tên thư mục..."
              autoFocus
              maxLength={100}
            />
          </div>

          <div>
            <Label className="mb-2 block">Màu sắc</Label>
            <div className="flex flex-wrap gap-2.5">
              {FOLDER_COLORS.map((c) => {
                const selected = color === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Chọn màu ${c}`}
                    aria-pressed={selected}
                    onClick={() => setColor(c)}
                    className={cn(
                      "w-9 h-9 rounded-full transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)]",
                      selected
                        ? "ring-2 ring-offset-2 ring-offset-background ring-[var(--animal-primary)] scale-110"
                        : "hover:scale-105",
                    )}
                    style={{ backgroundColor: c }}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <Label className="mb-2 block">Biểu tượng</Label>
            <div className="flex flex-wrap gap-2">
              {FOLDER_ICONS.map((iconKey) => {
                const IconComponent = iconMap[iconKey] || FolderIcon;
                const selected = icon === iconKey;
                return (
                  <button
                    key={iconKey}
                    type="button"
                    aria-label={`Chọn biểu tượng ${iconKey}`}
                    aria-pressed={selected}
                    onClick={() => setIcon(iconKey)}
                    className={cn(
                      "w-10 h-10 rounded-[14px] flex items-center justify-center transition-[border-color,background-color,color] duration-150 border-[1.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                      selected
                        ? "border-[var(--animal-primary)] bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]"
                        : "border-transparent hover:bg-[var(--animal-bg-secondary)] text-[var(--animal-text-body)]",
                    )}
                  >
                    <IconComponent className="h-5 w-5" />
                  </button>
                );
              })}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeModal}>
              Hủy
            </Button>
            <Button type="submit" disabled={isSubmitting || !name.trim()}>
              {isSubmitting
                ? "Đang lưu..."
                : mode === "edit"
                  ? "Cập nhật"
                  : "Tạo mới"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

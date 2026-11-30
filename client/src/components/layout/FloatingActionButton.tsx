import { Plus } from "lucide-react";
import { Button } from "@/components/ui";
import { useNoteModalStore } from "@/store";
import { useIsMobile } from "@/hooks";

export default function FloatingActionButton() {
  const { openCreateModal } = useNoteModalStore();
  const isMobile = useIsMobile();

  if (!isMobile) return null;

  return (
    <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-40">
      <Button
        size="icon"
        aria-label="Tạo ghi chú mới"
        className="h-12 w-12"
        onClick={() => openCreateModal()}
      >
        <Plus className="h-6 w-6" />
      </Button>
    </div>
  );
}

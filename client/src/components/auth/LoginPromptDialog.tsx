import { useLocation, useNavigate } from "react-router-dom";
import { LogIn, Sparkles, UserPlus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui";
import { useAuthPromptStore } from "@/store/authPromptStore";

export default function LoginPromptDialog() {
  const { isOpen, actionDescription, closePrompt } = useAuthPromptStore();
  const navigate = useNavigate();
  const location = useLocation();

  const handleGoTo = (path: "/login" | "/register") => {
    closePrompt();
    navigate(path, { state: { from: location } });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closePrompt()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto sm:mx-0 mb-2 flex h-11 w-11 items-center justify-center rounded-[16px] bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)]">
            <Sparkles className="h-5 w-5" />
          </div>
          <DialogTitle>Đăng nhập để bắt đầu ghi chú</DialogTitle>
          <DialogDescription>
            Bạn cần đăng nhập tài khoản MemoStack để{" "}
            <span className="font-semibold text-[var(--animal-text)]">
              {actionDescription}
            </span>
            . Phiên đăng nhập được lưu tự động trong 30 ngày.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={closePrompt}
            className="sm:mr-auto"
          >
            Để sau
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleGoTo("/register")}
            className="gap-1.5"
          >
            <UserPlus className="h-4 w-4" />
            Đăng ký
          </Button>
          <Button
            type="button"
            onClick={() => handleGoTo("/login")}
            className="gap-1.5"
          >
            <LogIn className="h-4 w-4" />
            Đăng nhập
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { templateApi } from "@/api/templates";
import { useAuthStore } from "@/store/authStore";
import type { NoteFormat } from "@/types";

export const TEMPLATES_QUERY_KEY = ["templates"];

export const useTemplates = (enabled = true) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: TEMPLATES_QUERY_KEY,
    queryFn: templateApi.getAll,
    enabled: isAuthenticated && enabled,
  });
};

export const useCreateTemplate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      name: string;
      description?: string;
      format?: NoteFormat;
      language?: string | null;
      content: string;
      tags?: string[];
      icon?: string;
    }) => templateApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TEMPLATES_QUERY_KEY });
      toast.success("Đã lưu làm mẫu ghi chú");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
};

export const useDeleteTemplate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => templateApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TEMPLATES_QUERY_KEY });
      toast.success("Đã xóa mẫu ghi chú");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
};

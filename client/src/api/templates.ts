import api from "./client";
import type { ApiResponse, NoteFormat, NoteTemplateItem } from "@/types";

export const templateApi = {
  getAll: async (): Promise<{
    builtIn: NoteTemplateItem[];
    custom: NoteTemplateItem[];
  }> => {
    const res = await api.get<
      never,
      ApiResponse<{ builtIn: NoteTemplateItem[]; custom: NoteTemplateItem[] }>
    >("/templates");
    return res.data;
  },

  create: async (payload: {
    name: string;
    description?: string;
    format?: NoteFormat;
    language?: string | null;
    content: string;
    tags?: string[];
    icon?: string;
  }): Promise<NoteTemplateItem> => {
    const res = await api.post<never, ApiResponse<NoteTemplateItem>>(
      "/templates",
      payload,
    );
    return res.data;
  },

  delete: async (id: string): Promise<{ deletedId: string }> => {
    const res = await api.delete<never, ApiResponse<{ deletedId: string }>>(
      `/templates/${id}`,
    );
    return res.data;
  },
};

import type { NoteFormat } from "@/types";
import { inferFormatAndLanguageFromFilename } from "./markdown";

/**
 * Phân tích file văn bản / markdown / code để trích xuất tiêu đề, nội dung, thẻ và định dạng
 */
export const parseImportedFile = async (
  file: File,
): Promise<{
  title: string;
  content: string;
  tags: string[];
  format: NoteFormat;
  language: string | null;
}> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = (e.target?.result as string) || "";
        const filename = file.name.replace(/\.[^/.]+$/, "");
        const inferred = inferFormatAndLanguageFromFilename(file.name);

        let title = filename || file.name;
        let content = text;
        let tags: string[] = [];

        // Parse markdown frontmatter nếu có
        if (inferred.format === "markdown" && text.startsWith("---")) {
          const endFrontmatterIndex = text.indexOf("---", 3);
          if (endFrontmatterIndex !== -1) {
            const frontmatter = text.substring(3, endFrontmatterIndex);
            content = text.substring(endFrontmatterIndex + 3).trim();

            const titleMatch = frontmatter.match(/title:\s*"([^"]+)"/);
            if (titleMatch) title = titleMatch[1];

            const tagsMatch = frontmatter.match(/tags:\s*\[(.*?)\]/);
            if (tagsMatch) {
              tags = tagsMatch[1]
                .split(",")
                .map((t) => t.trim().replace(/"/g, ""))
                .filter(Boolean);
            }
          }
        } else if (inferred.format === "plain") {
          const lines = text.split("\n");
          if (lines.length > 2 && lines[1].startsWith("---")) {
            title = lines[0].trim();
            content = lines.slice(2).join("\n").trim();

            const tagsMatch = content.match(/Thẻ:\s*(.+)$/m);
            if (tagsMatch) {
              tags = tagsMatch[1]
                .split(",")
                .map((t) => t.trim())
                .filter((t) => t !== "Không có");
              content = content.replace(/---\nThẻ:.*\nCập nhật:.*/s, "").trim();
            }
          }
        } else if (inferred.format === "code" && inferred.language) {
          title = file.name;
          tags = [inferred.language];
        }

        resolve({
          title,
          content,
          tags,
          format: inferred.format,
          language: inferred.language,
        });
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = () => reject(new Error("Không thể đọc file"));
    reader.readAsText(file);
  });
};

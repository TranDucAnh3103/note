import { Link } from "react-router-dom";
import {
  Pin,
  Code2,
  FileText,
  FolderOpen,
  CheckSquare,
  Square,
} from "lucide-react";
import type { Note } from "@/types";
import { Badge } from "@/components/ui";
import {
  formatSmartDate,
  getLanguageLabel,
  highlightTextNodes,
  stripMarkdownForPreview,
  truncate,
} from "@/utils";
import { useSettingsStore } from "@/store/settingsStore";
import { cn } from "@/lib/utils";

interface NoteTableViewProps {
  notes: Note[];
  searchQuery?: string;
  selectable?: boolean;
  selectedIds?: string[];
  onToggleSelect?: (noteId: string) => void;
}

export default function NoteTableView({
  notes,
  searchQuery,
  selectable = false,
  selectedIds = [],
  onToggleSelect,
}: NoteTableViewProps) {
  const { settings } = useSettingsStore();

  return (
    <div className="rounded-[22px] border-[1.5px] border-[var(--animal-border)]/75 bg-card overflow-x-auto">
      <table className="w-full text-left border-collapse min-w-[680px]">
        <thead>
          <tr className="border-b border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/65 text-xs font-bold text-[var(--animal-text-muted)]">
            {selectable && <th className="py-3 pl-4 pr-2 w-10">Chọn</th>}
            <th className="py-3 px-4">Tiêu đề &amp; Trích đoạn</th>
            <th className="py-3 px-3 w-36">Thư mục</th>
            <th className="py-3 px-3 w-28">Định dạng</th>
            <th className="py-3 px-3 w-44">Thẻ</th>
            <th className="py-3 px-4 w-32 text-right">Cập nhật</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--animal-border-subtle)]/70 text-sm">
          {notes.map((note) => {
            const isSelected = selectedIds.includes(note._id);
            const preview = truncate(
              stripMarkdownForPreview(note.content || "") || "Không có nội dung",
              80,
            );
            const fmt = note.format || "markdown";

            return (
              <tr
                key={note._id}
                className={cn(
                  "hover:bg-[var(--animal-bg-secondary)]/45 transition-colors",
                  isSelected && "bg-[var(--animal-primary-bg)]/50",
                )}
              >
                {selectable && (
                  <td className="py-3 pl-4 pr-2 align-middle">
                    <button
                      type="button"
                      onClick={() => onToggleSelect?.(note._id)}
                      aria-label={`Chọn ghi chú ${note.title}`}
                      aria-pressed={isSelected}
                      className="rounded-lg p-1 text-[var(--animal-text-muted)] hover:text-[var(--animal-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]"
                    >
                      {isSelected ? (
                        <CheckSquare className="h-4 w-4 text-[var(--animal-primary)]" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                  </td>
                )}

                <td className="py-3 px-4 align-top">
                  <Link
                    to={`/notes/${note._id}`}
                    className="block group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] rounded-lg"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-[var(--animal-text)] group-hover:text-[var(--animal-primary-active)]">
                      {note.isPinned && (
                        <Pin className="h-3.5 w-3.5 text-[var(--animal-primary)] fill-current shrink-0" />
                      )}
                      <span className="truncate max-w-[320px]">
                        {highlightTextNodes(
                          note.title,
                          searchQuery,
                          settings.highlightColor,
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--animal-text-muted)] truncate max-w-[360px] mt-0.5">
                      {highlightTextNodes(
                        preview,
                        searchQuery,
                        settings.highlightColor,
                      )}
                    </p>
                  </Link>
                </td>

                <td className="py-3 px-3 align-middle">
                  {note.folderId && typeof note.folderId === "object" ? (
                    <Link
                      to={`/folder/${note.folderId._id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                      style={{ color: note.folderId.color }}
                    >
                      <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate max-w-[110px]">
                        {note.folderId.name}
                      </span>
                    </Link>
                  ) : (
                    <span className="text-xs text-[var(--animal-text-muted)]">
                      —
                    </span>
                  )}
                </td>

                <td className="py-3 px-3 align-middle">
                  <Badge variant="outline" className="gap-1 text-[11px]">
                    {fmt === "code" ? (
                      <>
                        <Code2 className="h-3 w-3" />
                        <span>{getLanguageLabel(note.language)}</span>
                      </>
                    ) : fmt === "plain" ? (
                      <>
                        <FileText className="h-3 w-3" />
                        <span>Thuần</span>
                      </>
                    ) : (
                      <>
                        <FileText className="h-3 w-3" />
                        <span>MD</span>
                      </>
                    )}
                  </Badge>
                </td>

                <td className="py-3 px-3 align-middle">
                  <div className="flex flex-wrap gap-1">
                    {note.tags.slice(0, 2).map((tag) => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        className="text-[11px] max-w-[85px] truncate"
                      >
                        {tag}
                      </Badge>
                    ))}
                    {note.tags.length > 2 && (
                      <Badge variant="outline" className="text-[11px] tabular-nums">
                        +{note.tags.length - 2}
                      </Badge>
                    )}
                  </div>
                </td>

                <td className="py-3 px-4 align-middle text-right text-xs font-medium text-[var(--animal-text-muted)] tabular-nums">
                  {formatSmartDate(note.updatedAt)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

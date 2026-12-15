import { Note } from "@/types";
import toast from "react-hot-toast";

/**
 * Tạo file và tải xuống
 */
const downloadFile = (content: string, filename: string, type: string) => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

/**
 * Xử lý tên file an toàn
 */
const getSafeFilename = (title: string, extension: string) => {
  const safeName = title.replace(/[^a-zA-Z0-9\u00C0-\u1EF9\s]/g, "").trim() || "note";
  return `${safeName}.${extension}`;
};

/**
 * Xuất note ra định dạng TXT
 */
export const exportAsTxt = (note: Note) => {
  try {
    const content = `${note.title}\n${"-".repeat(note.title.length)}\n\n${note.content || ""}\n\n---\nThẻ: ${note.tags.join(", ") || "Không có"}\nCập nhật: ${new Date(note.updatedAt).toLocaleString("vi-VN")}`;
    
    downloadFile(content, getSafeFilename(note.title, "txt"), "text/plain;charset=utf-8");
    toast.success("Đã xuất file TXT");
  } catch (error) {
    console.error("Export error:", error);
    toast.error("Lỗi khi xuất file");
  }
};

/**
 * Xuất note ra định dạng Markdown (.md) có frontmatter
 */
export const exportAsMd = (note: Note) => {
  try {
    const folderName = typeof note.folderId === "object" ? note.folderId?.name : "None";
    
    // Tạo YAML Frontmatter
    const frontmatter = `---
title: "${note.title.replace(/"/g, '\\"')}"
date: ${new Date(note.createdAt).toISOString()}
updated: ${new Date(note.updatedAt).toISOString()}
tags: [${note.tags.map(t => `"${t}"`).join(", ")}]
folder: "${folderName || 'None'}"
---

`;

    const content = `${frontmatter}${note.content || ""}`;
    
    downloadFile(content, getSafeFilename(note.title, "md"), "text/markdown;charset=utf-8");
    toast.success("Đã xuất file Markdown");
  } catch (error) {
    console.error("Export error:", error);
    toast.error("Lỗi khi xuất file");
  }
};

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const buildStandaloneHtml = (note: Note, renderedBodyHtml?: string): string => {
  const safeTitle = escapeHtml(note.title || "MemoStack Note");
  const body = renderedBodyHtml || `<pre>${escapeHtml(note.content || "")}</pre>`;
  const tagsHtml = (note.tags || [])
    .map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`)
    .join(" ");

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    body {
      font-family: "Nunito", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #f8f8f0;
      color: #4a3520;
      margin: 0;
      padding: 32px 16px;
      line-height: 1.7;
    }
    .sheet {
      max-width: 820px;
      margin: 0 auto;
      background: ${note.color || "#f7f3df"};
      border: 1.5px solid #c4b89e;
      border-radius: 22px;
      padding: 32px;
    }
    h1.doc-title { margin-top: 0; color: #794f27; font-size: 1.85rem; }
    .meta { font-size: 0.85rem; color: #8a7b66; margin-bottom: 16px; }
    .tag {
      display: inline-block;
      background: #f0e8d8;
      border: 1px solid #c4b89e;
      border-radius: 999px;
      padding: 2px 10px;
      font-size: 0.78rem;
      margin-right: 6px;
    }
    pre, code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      background: #fffbe7;
      border-radius: 10px;
    }
    pre { padding: 14px; overflow-x: auto; border: 1px solid #e2d7c2; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid #c4b89e; padding: 8px 12px; text-align: left; }
    th { background: #f0e8d8; }
    blockquote {
      border-left: 4px solid #19c8b9;
      background: #f0e8d8;
      margin: 14px 0;
      padding: 10px 16px;
      border-radius: 0 12px 12px 0;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .sheet { border: none; border-radius: 0; padding: 0; }
    }
  </style>
</head>
<body>
  <main class="sheet">
    <h1 class="doc-title">${safeTitle}</h1>
    <div class="meta">Cập nhật: ${new Date(note.updatedAt).toLocaleString("vi-VN")}</div>
    ${tagsHtml ? `<div style="margin-bottom: 18px;">${tagsHtml}</div>` : ""}
    <article>${body}</article>
  </main>
</body>
</html>`;
};

export const exportAsHtml = (note: Note, renderedBodyHtml?: string) => {
  try {
    const html = buildStandaloneHtml(note, renderedBodyHtml);
    downloadFile(html, getSafeFilename(note.title, "html"), "text/html;charset=utf-8");
    toast.success("Đã xuất file HTML");
  } catch (error) {
    console.error("Export HTML error:", error);
    toast.error("Lỗi khi xuất file HTML");
  }
};

export const exportAsPdf = (note: Note, renderedBodyHtml?: string) => {
  try {
    const html = buildStandaloneHtml(note, renderedBodyHtml);
    const win = window.open("", "_blank", "noopener,noreferrer,width=920,height=720");
    if (!win) {
      toast.error("Trình duyệt đã chặn cửa sổ in. Hãy cho phép pop-up để xuất PDF.");
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
    }, 350);
  } catch (error) {
    console.error("Export PDF error:", error);
    toast.error("Lỗi khi mở trình in PDF");
  }
};

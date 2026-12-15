import type { NoteFormat } from "@/types";

export const CODE_LANGUAGES: Array<{ value: string; label: string }> = [
  { value: "typescript", label: "TypeScript" },
  { value: "javascript", label: "JavaScript" },
  { value: "tsx", label: "TSX" },
  { value: "jsx", label: "JSX" },
  { value: "python", label: "Python" },
  { value: "sql", label: "SQL" },
  { value: "json", label: "JSON" },
  { value: "html", label: "HTML" },
  { value: "css", label: "CSS" },
  { value: "bash", label: "Bash / Shell" },
  { value: "yaml", label: "YAML" },
  { value: "java", label: "Java" },
  { value: "go", label: "Go" },
  { value: "rust", label: "Rust" },
  { value: "cpp", label: "C / C++" },
  { value: "csharp", label: "C#" },
  { value: "php", label: "PHP" },
  { value: "dockerfile", label: "Dockerfile" },
  { value: "markdown", label: "Markdown" },
];

const EXTENSION_TO_LANGUAGE: Record<string, string> = {
  ts: "typescript",
  tsx: "tsx",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "jsx",
  py: "python",
  sql: "sql",
  json: "json",
  html: "html",
  htm: "html",
  css: "css",
  scss: "css",
  sh: "bash",
  bash: "bash",
  zsh: "bash",
  yml: "yaml",
  yaml: "yaml",
  java: "java",
  go: "go",
  rs: "rust",
  cpp: "cpp",
  cc: "cpp",
  cxx: "cpp",
  hpp: "cpp",
  c: "cpp",
  h: "cpp",
  cs: "csharp",
  php: "php",
};

export const SUPPORTED_IMPORT_EXTENSIONS = [
  ".txt",
  ".md",
  ...Object.keys(EXTENSION_TO_LANGUAGE).map((ext) => `.${ext}`),
];

export const inferFormatAndLanguageFromFilename = (
  filename: string,
): { format: NoteFormat; language: string | null } => {
  const lower = filename.toLowerCase().trim();
  if (lower === "dockerfile" || lower.endsWith("/dockerfile")) {
    return { format: "code", language: "dockerfile" };
  }
  const dotIdx = lower.lastIndexOf(".");
  const ext = dotIdx >= 0 ? lower.slice(dotIdx + 1) : "";

  if (ext === "md" || ext === "markdown") {
    return { format: "markdown", language: null };
  }
  if (ext === "txt") {
    return { format: "plain", language: null };
  }
  const lang = EXTENSION_TO_LANGUAGE[ext];
  if (lang) {
    return { format: "code", language: lang };
  }
  return { format: "markdown", language: null };
};

export const getLanguageLabel = (lang?: string | null): string => {
  if (!lang) return "CODE";
  const normalized = lang.toLowerCase().trim();
  const match = CODE_LANGUAGES.find((item) => item.value === normalized);
  if (match) return match.label;
  return normalized.toUpperCase();
};

export const stripMarkdownForPreview = (content: string): string => {
  if (!content) return "";

  return content
    .replace(/```[^\n]*\n?([\s\S]*?)```/g, " $1 ")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?(?:\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*)?/gim, "")
    .replace(/^\s*[-*+]\s+\[[xX ]\]\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/\$\$([\s\S]*?)\$\$/g, " $1 ")
    .replace(/\$([^$\n]+)\$/g, "$1")
    .replace(/^\s*[-*_]{3,}\s*$/gm, " ")
    .replace(/\|/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

export interface NoteSignals {
  hasCodeBlock: boolean;
  hasMath: boolean;
  hasMermaid: boolean;
  checklistTotal: number;
  checklistDone: number;
}

export const detectNoteSignals = (
  content: string,
  format?: NoteFormat,
  language?: string | null,
): NoteSignals => {
  if (!content) {
    return {
      hasCodeBlock: format === "code" || Boolean(language),
      hasMath: false,
      hasMermaid: false,
      checklistTotal: 0,
      checklistDone: 0,
    };
  }

  const hasMermaid = /```mermaid\b/i.test(content);
  const hasCodeBlock =
    format === "code" || /```[\w+-]*/.test(content);
  const hasMath =
    /\$\$[\s\S]+?\$\$/.test(content) ||
    /(?:^|[^\\])\$[^$\n]+\$/.test(content);

  const checklistMatches = content.match(/^\s*[-*+]\s+\[[xX ]\]/gm) || [];
  const checklistDoneMatches = content.match(/^\s*[-*+]\s+\[[xX]\]/gm) || [];

  return {
    hasCodeBlock,
    hasMath,
    hasMermaid,
    checklistTotal: checklistMatches.length,
    checklistDone: checklistDoneMatches.length,
  };
};

export interface TocItem {
  id: string;
  level: 1 | 2 | 3;
  text: string;
}

export const slugifyHeading = (text: string): string => {
  const base = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
  return base || "section";
};

export const extractMarkdownToc = (content: string): TocItem[] => {
  if (!content) return [];
  const lines = content.split("\n");
  const items: TocItem[] = [];
  const slugCount = new Map<string, number>();
  let inFence = false;

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = line.match(/^(#{1,3})\s+(.+?)\s*#*$/);
    if (!match) continue;

    const level = match[1].length as 1 | 2 | 3;
    const rawText = match[2]
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[*_~]/g, "")
      .trim();
    if (!rawText) continue;

    const baseSlug = slugifyHeading(rawText);
    const seen = slugCount.get(baseSlug) || 0;
    slugCount.set(baseSlug, seen + 1);
    const id = seen === 0 ? baseSlug : `${baseSlug}-${seen + 1}`;

    items.push({ id, level, text: rawText });
  }

  return items;
};

export const toggleChecklistItem = (
  content: string,
  targetIndex: number,
  nextChecked: boolean,
): string => {
  if (!content || targetIndex < 0) return content;
  const lines = content.split("\n");
  let inFence = false;
  let currentIdx = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = line.match(/^(\s*[-*+]\s+\[)[ xX](\].*)$/);
    if (!match) continue;

    if (currentIdx === targetIndex) {
      lines[i] = `${match[1]}${nextChecked ? "x" : " "}${match[2]}`;
      return lines.join("\n");
    }
    currentIdx += 1;
  }

  return content;
};

export const extractWikiLinks = (content: string): string[] => {
  if (!content) return [];
  const lines = content.split("\n");
  let inFence = false;
  const filteredLines: string[] = [];

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) filteredLines.push(line);
  }

  const joined = filteredLines.join("\n").replace(/`[^`\n]+`/g, " ");
  const out: string[] = [];
  const seen = new Set<string>();
  const regex = /\[\[([^\]\n|]+?)(?:\|[^\]\n]+)?\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(joined)) !== null) {
    const clean = match[1].trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
};

export const transformWikiLinksToMarkdown = (content: string): string => {
  if (!content) return "";
  const lines = content.split("\n");
  let inFence = false;

  return lines
    .map((line) => {
      if (/^\s*```/.test(line)) {
        inFence = !inFence;
        return line;
      }
      if (inFence) return line;

      // Split by inline code spans so we don't rewrite `[[literal]]`
      const parts = line.split(/(`[^`]*`)/g);
      return parts
        .map((part, idx) => {
          if (idx % 2 === 1) return part;
          return part.replace(
            /\[\[([^\]\n|]+?)(?:\|([^\]\n]+))?\]\]/g,
            (_full, target: string, alias?: string) => {
              const cleanTarget = target.trim();
              const label = (alias || cleanTarget).trim();
              return `[${label}](wikilink:${encodeURIComponent(cleanTarget)})`;
            },
          );
        })
        .join("");
    })
    .join("\n");
};

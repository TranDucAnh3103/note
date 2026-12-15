import { useMemo, useState, type ReactNode } from "react";
import { Check, Copy, Hash, WrapText } from "lucide-react";
import hljs from "highlight.js";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { getLanguageLabel } from "@/utils/markdown";

interface CodeBlockProps {
  code: string;
  language?: string | null;
  filename?: string | null;
  highlightedChildren?: ReactNode;
  defaultLineNumbers?: boolean;
  hasCustomColor?: boolean;
  className?: string;
}

export default function CodeBlock({
  code,
  language,
  filename,
  highlightedChildren,
  defaultLineNumbers = false,
  hasCustomColor = false,
  className,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [showLineNumbers, setShowLineNumbers] = useState(defaultLineNumbers);
  const [wrapLines, setWrapLines] = useState(false);

  const normalizedLang = useMemo(() => {
    if (!language) return "";
    const clean = language.toLowerCase().replace(/^language-/, "").trim();
    if (clean === "ts") return "typescript";
    if (clean === "js") return "javascript";
    if (clean === "py") return "python";
    if (clean === "sh" || clean === "shell") return "bash";
    if (clean === "yml") return "yaml";
    return clean;
  }, [language]);

  const highlightedHtml = useMemo(() => {
    if (highlightedChildren) return null;
    if (!code) return "";
    try {
      if (normalizedLang && hljs.getLanguage(normalizedLang)) {
        return hljs.highlight(code, {
          language: normalizedLang,
          ignoreIllegals: true,
        }).value;
      }
      return hljs.highlightAuto(code).value;
    } catch {
      return null;
    }
  }, [code, normalizedLang, highlightedChildren]);

  const lineCount = useMemo(() => {
    if (!code) return 1;
    const lines = code.split("\n");
    if (lines.length > 1 && lines[lines.length - 1] === "") {
      return lines.length - 1;
    }
    return lines.length;
  }, [code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Đã sao chép đoạn mã");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Không thể sao chép đoạn mã");
    }
  };

  const displayLabel = getLanguageLabel(normalizedLang || language);
  const effectiveLineNumbers = showLineNumbers && !wrapLines;

  return (
    <div
      className={cn(
        "copyable my-3 overflow-hidden rounded-[18px] border-[1.5px]",
        hasCustomColor
          ? "border-[#4a3520]/20 bg-[#fffdf5]/85"
          : "border-[var(--animal-border)]/75 bg-[var(--animal-bg-input)] dark:bg-[#191512]",
        className,
      )}
    >
      {/* Header toolbar */}
      <div
        className={cn(
          "flex flex-nowrap items-center justify-between gap-2 px-3 sm:px-3.5 py-2 border-b text-xs select-none",
          hasCustomColor
            ? "border-[#4a3520]/15 bg-[#f7efd8]/85 text-[#4a3520]"
            : "border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/85 text-[var(--animal-text-body)]",
        )}
      >
        <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 min-w-0">
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold whitespace-nowrap shrink-0",
              hasCustomColor
                ? "bg-[#4a3520]/10 text-[#4a3520]"
                : "bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]",
            )}
          >
            {displayLabel}
          </span>
          {filename && (
            <span className="truncate font-mono text-xs font-semibold opacity-85">
              {filename}
            </span>
          )}
          <span className="text-[11px] opacity-70 tabular-nums whitespace-nowrap shrink-0">
            {lineCount} dòng
          </span>
        </div>

        <div className="flex flex-nowrap items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowLineNumbers((v) => !v)}
            aria-label={showLineNumbers ? "Ẩn số dòng" : "Hiện số dòng"}
            aria-pressed={showLineNumbers}
            title="Số dòng"
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
              showLineNumbers
                ? "bg-[var(--animal-primary)] text-white"
                : "hover:bg-black/5 dark:hover:bg-white/10",
            )}
          >
            <Hash className="h-3 w-3" />
            <span className="hidden sm:inline">Số dòng</span>
          </button>

          <button
            type="button"
            onClick={() => setWrapLines((v) => !v)}
            aria-label={wrapLines ? "Tắt xuống dòng" : "Bật xuống dòng"}
            aria-pressed={wrapLines}
            title="Xuống dòng"
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
              wrapLines
                ? "bg-[var(--animal-primary)] text-white"
                : "hover:bg-black/5 dark:hover:bg-white/10",
            )}
          >
            <WrapText className="h-3 w-3" />
            <span className="hidden sm:inline">Wrap</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            aria-label="Sao chép đoạn mã"
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
              copied
                ? "bg-[var(--animal-success)] text-white"
                : "bg-card border border-[var(--animal-border-subtle)] hover:border-[var(--animal-border-hover)] text-[var(--animal-text)]",
            )}
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" />
                <span>Đã chép</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Sao chép</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Code body */}
      <div className="flex overflow-x-auto overscroll-x-contain">
        {effectiveLineNumbers && (
          <div
            aria-hidden="true"
            className={cn(
              "select-none py-3.5 px-3 text-right font-mono text-[12px] leading-[1.65] tabular-nums border-r shrink-0",
              hasCustomColor
                ? "border-[#4a3520]/10 text-[#8a7b66] bg-[#f7efd8]/40"
                : "border-[var(--animal-border-subtle)]/70 text-[var(--animal-text-muted)] bg-[var(--animal-bg-secondary)]/35",
            )}
          >
            {Array.from({ length: lineCount }, (_, idx) => (
              <div key={idx}>{idx + 1}</div>
            ))}
          </div>
        )}

        <pre
          className={cn(
            "memo-code-pre m-0 flex-1 py-3.5 px-4 text-[13px] leading-[1.65]",
            wrapLines
              ? "whitespace-pre-wrap break-words"
              : "whitespace-pre overflow-x-auto",
          )}
        >
          {highlightedChildren ? (
            <code className={cn("hljs", normalizedLang && `language-${normalizedLang}`)}>
              {highlightedChildren}
            </code>
          ) : highlightedHtml !== null ? (
            <code
              className={cn("hljs", normalizedLang && `language-${normalizedLang}`)}
              dangerouslySetInnerHTML={{ __html: highlightedHtml }}
            />
          ) : (
            <code>{code}</code>
          )}
        </pre>
      </div>
    </div>
  );
}

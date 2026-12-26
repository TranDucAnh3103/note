import { useEffect, useId, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  GitBranch,
  Maximize2,
  AlertTriangle,
} from "lucide-react";
import toast from "react-hot-toast";
import { useThemeStore } from "@/store/themeStore";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import CodeBlock from "./CodeBlock";

interface MermaidBlockProps {
  code: string;
  hasCustomColor?: boolean;
  onRendered?: (source: string, success: boolean) => void;
}

let renderCounter = 0;

export default function MermaidBlock({
  code,
  hasCustomColor = false,
  onRendered,
}: MermaidBlockProps) {
  const isDarkMode = useThemeStore((state) => state.isDarkMode);
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showSource, setShowSource] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const renderDiagram = async () => {
      if (!code.trim()) {
        setSvg("");
        setError(null);
        setIsLoading(false);
        onRendered?.(code, false);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const mermaidModule = await import("mermaid");
        const mermaid = mermaidModule.default;

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "base",
          themeVariables:
            isDarkMode && !hasCustomColor
              ? {
                  darkMode: true,
                  background: "#28221c",
                  primaryColor: "#183633",
                  primaryTextColor: "#f4ebd9",
                  primaryBorderColor: "#28d6c7",
                  lineColor: "#b5a690",
                  secondaryColor: "#332b23",
                  tertiaryColor: "#221d18",
                  fontFamily: "Nunito, sans-serif",
                }
              : {
                  darkMode: false,
                  background: "#f7f3df",
                  primaryColor: "#e6f9f6",
                  primaryTextColor: "#4a3520",
                  primaryBorderColor: "#19c8b9",
                  lineColor: "#725d42",
                  secondaryColor: "#f0e8d8",
                  tertiaryColor: "#fffbe7",
                  fontFamily: "Nunito, sans-serif",
                },
        });

        renderCounter += 1;
        const diagramId = `memo-mermaid-${reactId}-${renderCounter}`;
        const result = await mermaid.render(diagramId, code.trim());

        if (!cancelled) {
          setSvg(result.svg);
          setError(null);
          onRendered?.(code, true);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setSvg("");
          const msg =
            err instanceof Error
              ? err.message
              : "Cú pháp sơ đồ Mermaid chưa hợp lệ.";
          setError(msg);
          onRendered?.(code, false);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [code, isDarkMode, hasCustomColor, reactId, onRendered]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Đã sao chép mã Mermaid");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Không thể sao chép");
    }
  };

  const handleDownloadSvg = () => {
    if (!svg) return;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "memostack-diagram.svg";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Đã tải sơ đồ SVG");
  };

  return (
    <>
      <div
        className={cn(
          "copyable my-3 overflow-hidden rounded-[18px] border-[1.5px]",
          hasCustomColor
            ? "border-[#4a3520]/20 bg-[#fffdf5]/85"
            : "border-[var(--animal-border)]/75 bg-[var(--animal-bg-input)] dark:bg-[#191512]",
        )}
      >
        {/* Header */}
        <div
          className={cn(
            "flex flex-nowrap items-center justify-between gap-2 px-3 sm:px-3.5 py-2 border-b text-xs select-none",
            hasCustomColor
              ? "border-[#4a3520]/15 bg-[#f7efd8]/85 text-[#4a3520]"
              : "border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/85 text-[var(--animal-text-body)]",
          )}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold whitespace-nowrap shrink-0 bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]">
              <GitBranch className="h-3 w-3 shrink-0" />
              Mermaid
            </span>
          </div>

          <div className="flex flex-nowrap items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowSource((v) => !v)}
              aria-label={showSource ? "Xem sơ đồ" : "Xem mã nguồn Mermaid"}
              aria-pressed={showSource}
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-full px-2 sm:px-2.5 text-[11px] font-bold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                showSource
                  ? "bg-[var(--animal-primary)] text-white"
                  : "hover:bg-black/5 dark:hover:bg-white/10",
              )}
            >
              <Code2 className="h-3 w-3 shrink-0" />
              <span className="hidden sm:inline">{showSource ? "Xem sơ đồ" : "Mã nguồn"}</span>
            </button>

            {svg && !showSource && (
              <>
                <button
                  type="button"
                  onClick={() => setIsZoomOpen(true)}
                  aria-label="Phóng to sơ đồ"
                  className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-bold hover:bg-black/5 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]"
                >
                  <Maximize2 className="h-3 w-3" />
                  <span className="hidden sm:inline">Phóng to</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  aria-label="Tải sơ đồ SVG"
                  className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-bold hover:bg-black/5 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]"
                >
                  <Download className="h-3 w-3" />
                  <span className="hidden sm:inline">SVG</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleCopy}
              aria-label="Sao chép mã Mermaid"
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                copied
                  ? "bg-[var(--animal-success)] text-white"
                  : "bg-card border border-[var(--animal-border-subtle)] hover:border-[var(--animal-border-hover)] text-[var(--animal-text)]",
              )}
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              <span>{copied ? "Đã chép" : "Sao chép"}</span>
            </button>
          </div>
        </div>

        {/* Body */}
        {showSource ? (
          <CodeBlock
            code={code}
            language="markdown"
            hasCustomColor={hasCustomColor}
            className="my-0 border-0 rounded-none"
          />
        ) : isLoading ? (
          <div className="p-6 text-center text-xs font-semibold text-[var(--animal-text-muted)]">
            Đang vẽ sơ đồ Mermaid...
          </div>
        ) : error ? (
          <div className="p-4 space-y-3">
            <div className="flex items-start gap-2 rounded-[14px] border border-[var(--animal-warning)]/50 bg-[var(--animal-warning)]/15 p-3 text-xs font-semibold text-[#794f27] dark:text-[var(--animal-warning)]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p>Không thể dựng sơ đồ Mermaid.</p>
                <p className="font-normal opacity-85 mt-0.5 break-words">{error}</p>
              </div>
            </div>
            <pre className="memo-code-pre text-xs overflow-x-auto p-3 rounded-[12px] bg-[var(--animal-bg-secondary)]/70">
              <code>{code}</code>
            </pre>
          </div>
        ) : (
          <div
            className="p-4 overflow-x-auto flex justify-center [&_svg]:max-w-full [&_svg]:h-auto"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        )}
      </div>

      {/* Expanded diagram modal */}
      <Dialog open={isZoomOpen} onOpenChange={setIsZoomOpen}>
        <DialogContent className="w-[calc(100vw-1rem)] max-w-5xl max-h-[90dvh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-[var(--animal-primary)]" />
              Sơ đồ Mermaid
            </DialogTitle>
          </DialogHeader>
          <div
            className="flex-1 overflow-auto rounded-[18px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-content)] p-6 flex items-center justify-center [&_svg]:max-w-none"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

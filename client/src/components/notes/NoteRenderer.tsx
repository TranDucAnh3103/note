import {
  Children,
  isValidElement,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import {
  AlertTriangle,
  Flame,
  Info,
  Lightbulb,
  MessageSquareWarning,
} from "lucide-react";
import type { NoteFormat } from "@/types";
import { linkifyText } from "@/utils/string";
import { slugifyHeading, transformWikiLinksToMarkdown } from "@/utils/markdown";
import { cn } from "@/lib/utils";
import CodeBlock from "./CodeBlock";
import MermaidBlock from "./MermaidBlock";

interface NoteRendererProps {
  content: string;
  format?: NoteFormat;
  language?: string | null;
  hasCustomColor?: boolean;
  className?: string;
  onToggleCheckbox?: (index: number, nextChecked: boolean) => void;
  onWikiLinkClick?: (title: string) => void;
}

const extractTextFromReactNode = (node: ReactNode): string => {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextFromReactNode).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractTextFromReactNode(node.props.children);
  }
  return "";
};

const isSafeHref = (href?: string): boolean => {
  if (!href) return false;
  if (href.startsWith("#")) return true;
  try {
    const parsed = new URL(href, window.location.origin);
    return (
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:"
    );
  } catch {
    return false;
  }
};

type CalloutKind = "NOTE" | "TIP" | "IMPORTANT" | "WARNING" | "CAUTION";

const CALLOUT_STYLES: Record<
  CalloutKind,
  {
    label: string;
    icon: typeof Info;
    containerClass: string;
    titleClass: string;
  }
> = {
  NOTE: {
    label: "Ghi chú",
    icon: Info,
    containerClass:
      "border-l-4 border-[var(--animal-primary)] bg-[var(--animal-primary-bg)]/80",
    titleClass: "text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]",
  },
  TIP: {
    label: "Mẹo hay",
    icon: Lightbulb,
    containerClass:
      "border-l-4 border-[var(--animal-success)] bg-[var(--animal-success)]/12",
    titleClass: "text-[var(--animal-success-active)] dark:text-[var(--animal-success)]",
  },
  IMPORTANT: {
    label: "Quan trọng",
    icon: MessageSquareWarning,
    containerClass:
      "border-l-4 border-[#d97706] bg-[#fef3c7]/70 dark:bg-[#d97706]/15",
    titleClass: "text-[#b45309] dark:text-[#fbbf24]",
  },
  WARNING: {
    label: "Cảnh báo",
    icon: AlertTriangle,
    containerClass:
      "border-l-4 border-[var(--animal-warning)] bg-[var(--animal-warning)]/15",
    titleClass: "text-[#92400e] dark:text-[var(--animal-warning)]",
  },
  CAUTION: {
    label: "Chú ý cao",
    icon: Flame,
    containerClass:
      "border-l-4 border-[var(--animal-error)] bg-[var(--animal-error)]/12",
    titleClass: "text-[var(--animal-error-active)] dark:text-[var(--animal-error)]",
  },
};

const parseCalloutBlockquote = (children: ReactNode) => {
  const items = Children.toArray(children);
  for (let i = 0; i < items.length; i++) {
    const child = items[i];
    if (isValidElement<{ children?: ReactNode }>(child)) {
      const rawText = extractTextFromReactNode(child).trim();
      const match = rawText.match(
        /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*([\s\S]*)/i,
      );
      if (match) {
        const kind = match[1].toUpperCase() as CalloutKind;
        const remainder = match[2]?.trim();
        const restChildren = items.slice(i + 1);
        return { kind, remainder, restChildren };
      }
    }
  }
  return null;
};

export default function NoteRenderer({
  content,
  format = "markdown",
  language = null,
  hasCustomColor = false,
  className,
  onToggleCheckbox,
  onWikiLinkClick,
}: NoteRendererProps) {
  if (!content) {
    return null;
  }

  const slugCount = new Map<string, number>();
  let checkboxCounter = 0;

  const nextHeadingId = (children: ReactNode): string => {
    const text = extractTextFromReactNode(children).trim();
    const baseSlug = slugifyHeading(text);
    const seen = slugCount.get(baseSlug) || 0;
    slugCount.set(baseSlug, seen + 1);
    return seen === 0 ? baseSlug : `${baseSlug}-${seen + 1}`;
  };

  const renderedMarkdown =
    format === "markdown" ? transformWikiLinksToMarkdown(content) : content;

  if (format === "code") {
    return (
      <div className={cn("note-content", className)}>
        <CodeBlock
          code={content}
          language={language}
          defaultLineNumbers
          hasCustomColor={hasCustomColor}
          className="my-0"
        />
      </div>
    );
  }

  if (format === "plain") {
    return (
      <pre
        className={cn(
          "note-content whitespace-pre-wrap font-sans text-sm sm:text-base leading-relaxed bg-transparent p-0 overflow-visible break-words",
          hasCustomColor ? "text-[#4a3520]" : "text-[var(--animal-text-body)]",
          className,
        )}
      >
        {linkifyText(content)}
      </pre>
    );
  }

  return (
    <div
      className={cn(
        "note-content memo-markdown",
        hasCustomColor && "memo-markdown-pastel",
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          [
            rehypeHighlight,
            {
              ignoreMissing: true,
              plainText: ["mermaid", "math", "txt", "text", "plain"],
            },
          ],
          [rehypeKatex, { strict: false, throwOnError: false }],
        ]}
        components={{
          pre({ children }) {
            const childArray = Children.toArray(children);
            const firstChild = childArray[0];

            if (
              isValidElement<{
                className?: string;
                children?: ReactNode;
              }>(firstChild)
            ) {
              const codeClassName = firstChild.props.className || "";
              const langMatch = codeClassName.match(/language-([^\s]+)/i);
              const lang = langMatch ? langMatch[1].toLowerCase() : null;
              const rawCode = extractTextFromReactNode(
                firstChild.props.children,
              ).replace(/\n$/, "");

              if (lang === "mermaid") {
                return (
                  <MermaidBlock
                    code={rawCode}
                    hasCustomColor={hasCustomColor}
                  />
                );
              }

              return (
                <CodeBlock
                  code={rawCode}
                  language={lang}
                  highlightedChildren={firstChild.props.children}
                  defaultLineNumbers={rawCode.split("\n").length >= 4}
                  hasCustomColor={hasCustomColor}
                />
              );
            }

            const fallbackText = extractTextFromReactNode(children).replace(
              /\n$/,
              "",
            );
            return (
              <CodeBlock
                code={fallbackText}
                hasCustomColor={hasCustomColor}
                defaultLineNumbers={fallbackText.split("\n").length >= 4}
              />
            );
          },
          h1({ children, ...props }: ComponentPropsWithoutRef<"h1">) {
            const id = nextHeadingId(children);
            return (
              <h1 id={id} className="scroll-mt-24" {...props}>
                {children}
              </h1>
            );
          },
          h2({ children, ...props }: ComponentPropsWithoutRef<"h2">) {
            const id = nextHeadingId(children);
            return (
              <h2 id={id} className="scroll-mt-24" {...props}>
                {children}
              </h2>
            );
          },
          h3({ children, ...props }: ComponentPropsWithoutRef<"h3">) {
            const id = nextHeadingId(children);
            return (
              <h3 id={id} className="scroll-mt-24" {...props}>
                {children}
              </h3>
            );
          },
          a({ href, children, ...props }: ComponentPropsWithoutRef<"a">) {
            if (href?.startsWith("wikilink:")) {
              const rawTarget = href.slice("wikilink:".length);
              const decodedTarget = decodeURIComponent(rawTarget);
              return (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onWikiLinkClick?.(decodedTarget);
                  }}
                  title={`Mở liên kết ghi chú: ${decodedTarget}`}
                  className={cn(
                    "inline-flex items-baseline gap-0.5 rounded-[6px] px-1.5 py-0.5 text-[0.95em] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                    hasCustomColor
                      ? "bg-[#4a3520]/10 text-[#11645c] hover:bg-[#4a3520]/20"
                      : "bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] hover:bg-[var(--animal-primary)]/20",
                    !onWikiLinkClick && "cursor-default",
                  )}
                >
                  <span className="opacity-60">[[</span>
                  <span>{children}</span>
                  <span className="opacity-60">]]</span>
                </button>
              );
            }
            if (!isSafeHref(href)) {
              return <span>{children}</span>;
            }
            const isAnchor = href?.startsWith("#");
            return (
              <a
                href={href}
                target={isAnchor ? undefined : "_blank"}
                rel={isAnchor ? undefined : "noopener noreferrer"}
                onClick={(e) => e.stopPropagation()}
                className={cn(
                  "underline underline-offset-2 font-semibold break-words",
                  hasCustomColor
                    ? "text-[#11645c] decoration-[#11645c]/50 hover:decoration-[#11645c]"
                    : "text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] decoration-[var(--animal-primary)]/50 hover:decoration-[var(--animal-primary)]",
                )}
                {...props}
              >
                {children}
              </a>
            );
          },
          table({ children }) {
            return (
              <div className="my-4 overflow-x-auto rounded-[16px] border-[1.5px] border-[var(--animal-border-subtle)]">
                <table>{children}</table>
              </div>
            );
          },
          blockquote({ children }) {
            const callout = parseCalloutBlockquote(children);
            if (callout) {
              const style = CALLOUT_STYLES[callout.kind];
              const Icon = style.icon;
              return (
                <div
                  className={cn(
                    "my-4 rounded-r-[16px] px-4 py-3 text-sm leading-relaxed",
                    style.containerClass,
                    hasCustomColor && "bg-white/60 text-[#4a3520]",
                  )}
                >
                  <div
                    className={cn(
                      "flex items-center gap-1.5 font-extrabold text-xs mb-1",
                      style.titleClass,
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{style.label}</span>
                  </div>
                  {callout.remainder && <p className="m-0">{callout.remainder}</p>}
                  {callout.restChildren}
                </div>
              );
            }
            return <blockquote>{children}</blockquote>;
          },
          input({
            type,
            checked,
            disabled: _disabled,
            ...props
          }: ComponentPropsWithoutRef<"input">) {
            if (type === "checkbox") {
              const currentIndex = checkboxCounter;
              checkboxCounter += 1;
              if (onToggleCheckbox) {
                return (
                  <input
                    type="checkbox"
                    checked={Boolean(checked)}
                    onChange={(e) => {
                      e.stopPropagation();
                      onToggleCheckbox(currentIndex, e.target.checked);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    aria-label="Đánh dấu hoàn thành mục công việc"
                    className="cursor-pointer accent-[var(--animal-primary)] h-4 w-4 align-middle mr-1.5 rounded"
                    {...props}
                  />
                );
              }
              return (
                <input
                  type="checkbox"
                  checked={Boolean(checked)}
                  readOnly
                  disabled
                  aria-label="Mục danh sách công việc"
                  {...props}
                />
              );
            }
            return <input type={type} {...props} />;
          },
        }}
      >
        {renderedMarkdown}
      </ReactMarkdown>
    </div>
  );
}

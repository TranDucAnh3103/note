import type { ReactNode } from "react";
import { createElement } from "react";

export const truncate = (str: string, length: number): string => {
  if (str.length <= length) return str;
  return str.slice(0, length) + "...";
};

export const stripHtml = (html: string): string => {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  return doc.body.textContent || "";
};

export const escapeRegExp = (str: string): string => {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

export const slugify = (str: string): string => {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

export const capitalize = (str: string): string => {
  return str.charAt(0).toUpperCase() + str.slice(1);
};

export const highlightTextNodes = (
  text: string,
  query?: string,
  color = "#fef08a",
): ReactNode => {
  if (!query || !query.trim() || !text) return text;
  const escaped = escapeRegExp(query.trim());
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  const normalizedQuery = query.trim().toLowerCase();

  return parts.map((part, i) =>
    part.toLowerCase() === normalizedQuery
      ? createElement(
          "mark",
          {
            key: i,
            style: {
              backgroundColor: color,
              color: "#4a3520",
              padding: "0 3px",
              borderRadius: "4px",
            },
          },
          part,
        )
      : part,
  );
};

const URL_SPLIT_REGEX = /(https?:\/\/[^\s<>"{}|\\^`[\]]+)/gi;

const isSafeHttpUrl = (candidate: string): boolean => {
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

/**
 * Convert text containing safe http/https URLs into React elements with clickable links
 */
export const linkifyText = (text: string): ReactNode => {
  if (!text) return text;

  const parts = text.split(URL_SPLIT_REGEX);
  if (parts.length === 1) return text;

  return parts.map((part, index) => {
    if (index % 2 === 1 && isSafeHttpUrl(part)) {
      return createElement(
        "a",
        {
          key: index,
          href: part,
          target: "_blank",
          rel: "noopener noreferrer",
          className:
            "text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] underline decoration-[var(--animal-primary)]/50 underline-offset-2 hover:decoration-[var(--animal-primary)] break-all",
          onClick: (e: React.MouseEvent) => e.stopPropagation(),
        },
        part,
      );
    }
    return part;
  });
};

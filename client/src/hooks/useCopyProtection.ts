import { useEffect } from "react";

const DEFAULT_ALLOWED_SELECTORS = [
  ".note-content",
  ".copyable",
  "input",
  "textarea",
  "[contenteditable='true']",
];

const resolveTargetElement = (target: EventTarget | null): Element | null => {
  if (!target) return null;
  if (target instanceof Element) return target;
  if (target instanceof Node) return target.parentElement;
  return null;
};

/**
 * Bảo vệ copy ngoài vùng nội dung ghi chú/nhập liệu được phép,
 * tránh gây lỗi trên Text node và không tạo lại listener mỗi lần render.
 */
export const useCopyProtection = (
  allowedSelectors: string[] = DEFAULT_ALLOWED_SELECTORS,
) => {
  const selectorsKey = allowedSelectors.join(",");

  useEffect(() => {
    const selectors = selectorsKey ? selectorsKey.split(",") : [];

    const isInsideAllowedArea = (target: EventTarget | null) => {
      const element = resolveTargetElement(target);
      if (!element) return false;
      return selectors.some((selector) => element.closest(selector) !== null);
    };

    const handleCopy = (e: ClipboardEvent) => {
      if (!isInsideAllowedArea(e.target)) {
        e.preventDefault();
      }
    };

    const handleSelectStart = (e: Event) => {
      if (!isInsideAllowedArea(e.target)) {
        e.preventDefault();
      }
    };

    const style = document.createElement("style");
    style.id = "copy-protection-style";
    style.textContent = `
      body {
        -webkit-user-select: none;
        user-select: none;
      }
      .note-content, .copyable, input, textarea, [contenteditable='true'] {
        -webkit-user-select: text;
        user-select: text;
      }
    `;
    document.head.appendChild(style);

    document.addEventListener("copy", handleCopy);
    document.addEventListener("selectstart", handleSelectStart);

    return () => {
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("selectstart", handleSelectStart);
      style.remove();
    };
  }, [selectorsKey]);
};

export default useCopyProtection;

import test from "node:test";
import assert from "node:assert/strict";
import {
  inferFormatAndLanguageFromFilename,
  stripMarkdownForPreview,
  detectNoteSignals,
  slugifyHeading,
  extractMarkdownToc,
  toggleChecklistItem,
  extractWikiLinks,
  transformWikiLinksToMarkdown,
} from "../src/utils/markdown";
import { computeLineDiff } from "../src/utils/diff";
import {
  clampDonutCenter,
  getSliceIndexFromPoint,
  getSliceItemPosition,
  describeDonutSectorPath,
} from "../src/utils/donutGeometry";

test("Đợt 2: inferFormatAndLanguageFromFilename detects code, markdown, and plain files", () => {
  assert.deepEqual(inferFormatAndLanguageFromFilename("Dockerfile"), {
    format: "code",
    language: "dockerfile",
  });
  assert.deepEqual(inferFormatAndLanguageFromFilename("notes.md"), {
    format: "markdown",
    language: null,
  });
  assert.deepEqual(inferFormatAndLanguageFromFilename("readme.txt"), {
    format: "plain",
    language: null,
  });
  assert.deepEqual(inferFormatAndLanguageFromFilename("server.ts"), {
    format: "code",
    language: "typescript",
  });
});

test("Đợt 2: stripMarkdownForPreview & detectNoteSignals accurately classify content", () => {
  const md = [
    "# Kế hoạch Sprint",
    "> [!TIP] Gợi ý quan trọng",
    "- [x] Hoàn thành API",
    "- [ ] Kiểm thử UI",
    "Công thức: $a^2 + b^2 = c^2$",
    "```mermaid",
    "flowchart LR",
    "  A --> B",
    "```",
  ].join("\n");

  const preview = stripMarkdownForPreview(md);
  assert.ok(preview.includes("Kế hoạch Sprint"));
  assert.ok(!preview.includes("[!TIP]"));

  const signals = detectNoteSignals(md, "markdown", null);
  assert.equal(signals.hasCodeBlock, true);
  assert.equal(signals.hasMath, true);
  assert.equal(signals.hasMermaid, true);
  assert.equal(signals.checklistTotal, 2);
  assert.equal(signals.checklistDone, 1);
});

test("Đợt 5: slugifyHeading & extractMarkdownToc handle Vietnamese accents, duplicates & code fences", () => {
  assert.equal(slugifyHeading("Kiến trúc Hệ thống!"), "kien-truc-he-thong");
  assert.equal(slugifyHeading("Đường dẫn API"), "duong-dan-api");

  const doc = [
    "# Tổng quan",
    "## Cài đặt",
    "## Cài đặt",
    "```bash",
    "# Heading inside code block should be ignored",
    "```",
    "### Ghi chú cuối",
    "#### H4 ignored by TOC",
  ].join("\n");

  const toc = extractMarkdownToc(doc);
  assert.deepEqual(toc, [
    { id: "tong-quan", level: 1, text: "Tổng quan" },
    { id: "cai-dat", level: 2, text: "Cài đặt" },
    { id: "cai-dat-2", level: 2, text: "Cài đặt" },
    { id: "ghi-chu-cuoi", level: 3, text: "Ghi chú cuối" },
  ]);
});

test("Đợt 5: toggleChecklistItem flips exact checkbox index while skipping code blocks", () => {
  const doc = [
    "- [ ] Task zero",
    "```md",
    "- [ ] Fake checkbox inside code",
    "```",
    "- [x] Task one",
    "- [ ] Task two",
  ].join("\n");

  const step1 = toggleChecklistItem(doc, 1, false);
  assert.ok(step1.includes("- [ ] Task zero"));
  assert.ok(step1.includes("- [ ] Fake checkbox inside code"));
  assert.ok(step1.includes("- [ ] Task one"));
  assert.ok(step1.includes("- [ ] Task two"));

  const step2 = toggleChecklistItem(step1, 2, true);
  assert.ok(step2.includes("- [x] Task two"));
});

test("Đợt 6: extractWikiLinks & transformWikiLinksToMarkdown handle aliases, inline code & fences", () => {
  const doc = [
    "Đọc [[Kiến thức React]] và [[Docker Compose|Docker]].",
    "Tránh sửa `[[Inline Literal]]` trong code.",
    "```ts",
    'const s = "[[CodeFence]]";',
    "```",
  ].join("\n");

  assert.deepEqual(extractWikiLinks(doc), ["Kiến thức React", "Docker Compose"]);

  const transformed = transformWikiLinksToMarkdown(doc);
  assert.ok(transformed.includes("[Kiến thức React](wikilink:Ki%E1%BA%BFn%20th%E1%BB%A9c%20React)"));
  assert.ok(transformed.includes("[Docker](wikilink:Docker%20Compose)"));
  assert.ok(transformed.includes("`[[Inline Literal]]`"));
  assert.ok(transformed.includes('const s = "[[CodeFence]]";'));
});

test("Đợt 6: computeLineDiff returns accurate line additions, removals, and matches", () => {
  const oldText = "line 1\nline 2\nline 3";
  const newText = "line 1\nline 2 updated\nline 3\nline 4";
  const diff = computeLineDiff(oldText, newText);

  assert.deepEqual(
    diff.map((d) => ({ type: d.type, text: d.text })),
    [
      { type: "same", text: "line 1" },
      { type: "remove", text: "line 2" },
      { type: "add", text: "line 2 updated" },
      { type: "same", text: "line 3" },
      { type: "add", text: "line 4" },
    ],
  );
});

test("Mobile Radial UI: donutGeometry clamps centers, maps slices, and builds SVG arc paths", () => {
  // Clamp near top-left & bottom-right corners on 375x667 mobile screen
  const topLeft = clampDonutCenter(20, 30, 96, 375, 667, 12);
  assert.deepEqual(topLeft, { x: 108, y: 108 });

  const bottomRight = clampDonutCenter(365, 650, 96, 375, 667, 12);
  assert.deepEqual(bottomRight, { x: 267, y: 559 });

  // Inside deadzone or outside limit -> null
  assert.equal(getSliceIndexFromPoint(10, 5, 4, 26, 148), null);
  assert.equal(getSliceIndexFromPoint(0, -180, 4, 26, 148), null);

  // 4 slices clockwise from 12 o'clock (-90deg)
  assert.equal(getSliceIndexFromPoint(0, -60, 4), 0); // Top
  assert.equal(getSliceIndexFromPoint(60, 0, 4), 1);  // Right
  assert.equal(getSliceIndexFromPoint(0, 60, 4), 2);  // Bottom
  assert.equal(getSliceIndexFromPoint(-60, 0, 4), 3); // Left

  // Position at 12 o'clock for index 0
  const topItem = getSliceItemPosition(0, 4, 66);
  assert.equal(topItem.x, 0);
  assert.equal(topItem.y, -66);

  // Valid SVG sector path
  const d = describeDonutSectorPath(96, 96, 36, 93, -135, -45);
  assert.ok(d.startsWith("M "));
  assert.ok(d.endsWith("Z"));
});

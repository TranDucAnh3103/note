export interface DiffLine {
  type: "same" | "add" | "remove";
  text: string;
  oldLine?: number;
  newLine?: number;
}

/**
 * Compute a readable line-by-line LCS diff between oldText and newText.
 * Caps LCS matrix at 400x400 lines with a linear fallback for huge documents.
 */
export const computeLineDiff = (
  oldText: string,
  newText: string,
): DiffLine[] => {
  const a = (oldText || "").split("\n");
  const b = (newText || "").split("\n");

  if (a.length * b.length > 160000) {
    // Lightweight fallback for very large files
    const out: DiffLine[] = [];
    const maxLen = Math.max(a.length, b.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (i < a.length && i < b.length && a[i] === b[i]) {
        out.push({ type: "same", text: a[i], oldLine: i + 1, newLine: i + 1 });
      } else {
        if (i < a.length) {
          out.push({ type: "remove", text: a[i], oldLine: i + 1 });
        }
        if (i < b.length) {
          out.push({ type: "add", text: b[i], newLine: i + 1 });
        }
      }
    }
    return out;
  }

  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: "same", text: a[i], oldLine: i + 1, newLine: j + 1 });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: "remove", text: a[i], oldLine: i + 1 });
      i += 1;
    } else {
      result.push({ type: "add", text: b[j], newLine: j + 1 });
      j += 1;
    }
  }

  while (i < m) {
    result.push({ type: "remove", text: a[i], oldLine: i + 1 });
    i += 1;
  }
  while (j < n) {
    result.push({ type: "add", text: b[j], newLine: j + 1 });
    j += 1;
  }

  return result;
};

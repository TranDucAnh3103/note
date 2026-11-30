---
name: animal-island-ui-style
description: >
  MemoStack-adapted Animal Island UI Design System (based on guokaigdg/animal-island-ui v4.0.2).
  Use whenever building or modifying MemoStack UI components, pages, or styles so every surface
  preserves warm parchment/espresso tones, mint-teal accents, pill controls, 3D primary button
  depth, yellow/mint focus rings, Nunito typography, and mobile-PWA ergonomics.
---

# Animal Island UI Style — MemoStack Adaptation

Reference: https://github.com/guokaigdg/animal-island-ui

## 1. The 7 Design Laws

1. **Color (Warmth Only)**:
   - **Light Mode (Warm Parchment)**: main background `--animal-bg` (`#f8f8f0`), card/modal surface `--animal-bg-content` (`#f7f3df`), secondary surface `--animal-bg-secondary` (`#f0e8d8`), input surface `--animal-bg-input` (`#fffbe7`), earth-brown text `--animal-text` (`#794f27`) / `--animal-text-body` (`#725d42`) / `--animal-text-muted` (`#8a7b66`), mint-teal primary `--animal-primary` (`#19c8b9`).
   - **Dark Mode (Warm Espresso)**: main background `#1e1a16`, card/modal surface `#28221c`, input `#221d18`, warm cream text `#f4ebd9` / `#e2d6c3`, luminous mint primary `#28d6c7`.
   - **Never** use pure black (`#000`, `#111`) text or cold gray (`#fafafa`, `#f5f5f5`, `#111827`) backgrounds.
2. **Radius**:
   - Minimum `12px` (`--animal-radius-sm`) on interactive controls.
   - Buttons & Inputs: `50px` pills (`rounded-full`).
   - Cards: `20px` (`rounded-[20px]`).
   - Dialogs / Popovers: `18px–24px`.
3. **Depth with Discipline**:
   - Thick 3D pixel-stack shadow (`0 4px 0 0 var(--animal-shadow-btn)` + hover `-1px` / active `+2px`) is **ONLY** for `Button` `default` (Primary) and `destructive` (Danger Primary).
   - `outline`, `secondary`, `ghost` buttons use soft warm elevation (`--animal-shadow-sm`), never thick 3D shadow.
   - **Cards have NO box-shadow by default**; depth comes from warm background + `1.5px` sand border (`--animal-border`), lifting `-2px` (`-translate-y-0.5`) only when `hoverable`.
   - **Switch** has an inset track shadow only; the circular handle is flat with a `2.5px` border and no outer box-shadow.
   - **Input** shadow is opt-in (`shadow={true}`).
4. **Typography**:
   - Font family: `'Nunito', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`.
   - Weight scale: body `500`, headings/buttons `600–700`, stat numbers `800–900`, placeholders `400`. Never below `400`.
5. **Motion**:
   - Use `cubic-bezier(0.4, 0, 0.2, 1)` over `0.15s–0.35s`.
   - Always honor `@media (prefers-reduced-motion: reduce)`.
6. **Focus Rings**:
   - Yellow (`#ffcc00` / `--animal-focus-yellow`) for Inputs, Textareas, Selects, Switches.
   - Mint (`#19c8b9` / `--animal-primary`) for Buttons and links.
   - **Never** use cold blue (`#0066ff`, `#3b82f6`) focus rings.
7. **Mobile PWA Ergonomics**:
   - All `<input>`, `<textarea>`, `<select>` MUST use `text-base sm:text-sm` (`>= 16px` on mobile) to prevent iOS Safari auto-zoom.
   - Use `100dvh` and `env(safe-area-inset-*)` on full-height shells and fixed bars.
   - Maintain `>= 44px` touch targets on mobile.

## 2. Shared Component Catalog (`@/components/ui`)

Always reuse `@/components/ui` primitives instead of raw HTML `<button>`, `<input>`, `<select>`, `<textarea>`:

- `Button` (`default`, `destructive`, `outline`, `secondary`, `ghost`, `link`; `default`, `sm`, `lg`, `icon`, `icon-sm`)
- `Input` (`shadow?: boolean`, `status?: "error" | "warning"`)
- `Textarea`
- `Select` (styled native `<select>` compatible with `react-hook-form`)
- `Switch`
- `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` (`hoverable?: boolean`, `variant?: "default" | "dashed"`)
- `Badge` (`default`, `secondary`, `soft`, `destructive`, `outline`, `success`, `warning`; optional `onRemove`)
- `Dialog`, `AlertDialog`, `DropdownMenu`
- `EmptyState` (`bordered?: boolean`)
- `Skeleton` (`variant?: "text" | "rect" | "circle" | "card"`)
- `Pagination` (`total`, `page`, `pageSize`, `onPageChange`)
- `LoadingScreen`, `Label`, `FloatingChat`

## 3. Pastel Note Contrast Rule

When a NoteCard or NoteDetail surface renders a user-chosen pastel `note.color` (e.g. `#fef08a`, `#bbf7d0`), always pair it with dark warm brown ink (`#4a3520` / `#614a32`) regardless of whether Dark Mode is active so text contrast always satisfies WCAG AA.

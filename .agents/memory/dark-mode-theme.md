---
name: Dark mode global default
description: The app runs in permanent dark mode via class="dark" on the html element; color conventions for dark-compatible UI.
---

## Rule
The app is **permanently dark**. `index.html` has `<html class="dark">`. Do not add a light/dark toggle — dark is the brand choice.

**Why:** The app targets Indian gaming/reward users; dark mode feels more premium and consistent with the existing dark hero sections. Switching from the old light default removed jarring black-hero → white-content transitions across Plans, Draws, and Blog pages.

**How to apply:**
- Dark CSS variables (in `index.css` `.dark` block):
  - `--background: 220 25% 6%` (very dark navy)
  - `--card: 220 22% 9%` (slightly lighter — creates visible card depth)
  - `--card-border: 220 18% 18%`
  - `--muted-foreground: 220 12% 55%`
- For color accents (status indicators, badges): use opacity classes like `bg-green-500/10 text-green-400`, NOT `bg-green-50 text-green-700` — the latter is light-mode only and looks wrong in dark.
- Banner styles in layout.tsx: use `bg-blue-500/10 border-blue-500/25 text-blue-300` pattern, not `bg-blue-50 border-blue-200 text-blue-800`.
- Hardcoded `bg-black` hero sections still work fine — they blend with the dark background.
- `bg-white` must always be replaced with `bg-card` in any new or existing components.
- Font loading: Inter weights 400;500;600;700;800;900 are loaded (900 = font-black). Needed since the app uses `font-black` on price displays and headings.

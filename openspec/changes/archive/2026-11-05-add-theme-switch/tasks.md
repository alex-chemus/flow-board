# Tasks

## 1. Color scheme

- [x] 1.1 Add `color-scheme: light` on `:root` and `color-scheme: dark` on `.dark` in `app/globals.css`. Leave `@custom-variant dark (&:is(.dark *));` and the existing token values unchanged. Verify by reading `app/globals.css`: both `color-scheme` declarations are present and the `@custom-variant` line is unchanged.

## 2. Select primitive

- [x] 2.1 Add the Select with `npx shadcn@latest add select` so it matches style `base-vega`. Verify `components/ui/select.tsx` exists, imports from `@base-ui/react`, and does not import `radix-ui`.

## 3. Theme control

- [x] 3.1 Add a blocking inline script in the `<head>` of `app/layout.tsx` that toggles the `dark` class on `document.documentElement`: on when `localStorage.theme === "dark"`, off when `localStorage.theme === "light"`, and otherwise on only when `matchMedia("(prefers-color-scheme: dark)")` matches. Set `suppressHydrationWarning` on `<html>`. Verify by reading `app/layout.tsx` for the script text and the attribute.
- [x] 3.2 Create client component `app/components/theme-select.tsx` that renders the generated Select with options «Системная» (`system`), «Светлая» (`light`), and «Тёмная» (`dark`), `aria-label="Цветовая тема"`, and `size="sm"`. Read and write `localStorage` key `theme` via `useSyncExternalStore` (server snapshot `"system"`; choosing system removes the key). Subscribe to `matchMedia` while the choice is system, and to `storage` so other tabs update. Follow the generated Select's `value` / `onValueChange` types and ignore a null change. Verify by reading the component for the three labels, the storage key, and both subscriptions.
- [x] 3.3 Render `ThemeSelect` in the `app/layout.tsx` header immediately to the left of `AuthStatus`, in a `flex items-center justify-end` row. Leave `AuthStatus` a server component. Verify by reading the header: `ThemeSelect` is the first child and `AuthStatus` is the second.
- [x] 3.4 Do not add a semantic anchor or CONTRACT. Theme selection is not auth, password hashing, board access, task priority, board sharing, or delete-user handling. Verify `app/components/theme-select.tsx` contains no `[ANCHOR:` block.

## 4. Architecture graph

- [x] 4.1 Update `docs/architecture/project-graph.xml` in this same change: add component `colorTheme` (`type="feature"`, `file="app/components/theme-select.tsx"`), a connection noting it sits beside `authStatusUI` in the shared header, and a decision dated 2026-11-02 that the theme is a per-browser `localStorage` preference applied as the `dark` class on `<html>`, switched with a shadcn Select to the left of `AuthStatus`, and not stored on `user`. Verify by reading the graph for `colorTheme` and that decision summary.

## 5. Integration

- [x] 5.1 In the browser, exercise `specs/color-theme/spec.md` on the home page, `/login`, and `/register`: system theme follows the OS on a first visit; light stays light when the OS is dark and dark stays dark when the OS is light; choosing system again follows the OS; a reload keeps the choice; signing in or out does not change it; the select is top-right, immediately left of the auth links when signed out and left of the username and «Выйти» when signed in, and shows the selected Russian label; an OS change updates the page only while system is selected; a saved dark choice does not flash light on load; a second tab follows a change made in the first. Verify each scenario holds.

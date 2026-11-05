# Design

## Context

See `proposal.md` for motivation. Current code that shapes the approach:

- shadcn is already initialized (`components.json`, style `base-vega`, `@base-ui/react`). [components/ui/button.tsx](components/ui/button.tsx) imports `@base-ui/react/button` and `cn` from the `cn` package. There is no `components/ui/select.tsx`.
- [app/globals.css](app/globals.css) already defines light tokens on `:root`, dark tokens on `.dark`, and `@custom-variant dark (&:is(.dark *));`. Nothing adds the `dark` class, and there is no `prefers-color-scheme` rule left, so the dark palette never activates. `color-scheme` is not set.
- [app/layout.tsx](app/layout.tsx) renders a header with `justify-end` and only `AuthStatus`. `html` has no `suppressHydrationWarning`.
- Existing `dark:` utilities on the home page, login, register, and header already match this class variant. They do not need rewriting.
- No test runner is configured. Verification is manual in the browser.

## Goals / Non-Goals

**Goals:**

- One source of truth for appearance: the `dark` class on `<html>`, set before first paint.
- The select, the shadcn tokens, and native controls (`color-scheme`) all follow that class.
- The control sits in the existing header, to the left of `AuthStatus`.

**Non-Goals:**

- Syncing the theme to the `user` row or across devices.
- `next-themes` or a second theme implementation.
- Restyling pages that already use `dark:` or shadcn tokens.
- Changing `html lang` (it is still `en` while the auth UI is Russian).
- A project-wide test runner.

## Decisions

### 1. Class on `<html>`, not a media query and not `next-themes`

Tailwind's `dark` variant in this repo is already class-based. A blocking inline script in the root layout `<head>` sets the class before paint:

- `localStorage.theme === "dark"` adds `dark`.
- `localStorage.theme === "light"` removes `dark`.
- A missing key means system: add `dark` only when `matchMedia("(prefers-color-scheme: dark)")` matches.

`html` gets `suppressHydrationWarning` because the server markup has no class and the script adds one before hydration.

Alternative considered: `next-themes`. Rejected. It wraps the same script and `localStorage`, and the app does not need the extra dependency. Alternative considered: leaving `prefers-color-scheme` in CSS and only overriding with a class. Rejected. Two sources of truth would let a forced light theme fight the OS media query on the shadcn tokens.

### 2. `localStorage` key `theme`, absence means system

Values are `"light"` and `"dark"`. Choosing system removes the key. The client control reads the key with `useSyncExternalStore`, with a server snapshot of `"system"`, so the select does not hydration-mismatch. While the snapshot is system, the control subscribes to `matchMedia` and updates the class when the OS theme changes. A `storage` listener updates other tabs.

Alternative considered: a cookie read in the server layout. Rejected for this change. The blocking script already prevents a flash, and a cookie would be sent on every request for a preference that is not account state.

### 3. shadcn Select from the CLI, Base UI, not a Radix paste

Add the component with `npx shadcn@latest add select` so `components/ui/select.tsx` matches `base-vega` and `@base-ui/react`, the same way the button was added. Wire it in a client component `app/components/theme-select.tsx`. Follow the generated `value` / `onValueChange` types. Do not copy a Radix Select source: this registry style does not use Radix.

The trigger uses `size="sm"`, `aria-label="Цветовая тема"`, and the three Russian options. `AuthStatus` stays a server component. The header is `flex items-center justify-end` with a gap; `ThemeSelect` is the first child, `AuthStatus` the second. No `position: fixed`.

### 4. `color-scheme` only; do not rewrite the shadcn variant

Add `color-scheme: light` on `:root` and `color-scheme: dark` on `.dark`. Leave `@custom-variant dark (&:is(.dark *));` and the token blocks unchanged. That variant styles descendants of `.dark`, not the `html` element itself, so `color-scheme` belongs on `.dark` directly rather than behind a `dark:` utility.

### 5. No semantic anchor

This change does not touch auth, password hashing, board access, task priority, board sharing, or cascading delete. No anchor, CONTRACT, or structured log is added. `AuthStatus` is only a layout neighbor.

### 6. Record the decision in the architecture graph

In the same change, update [docs/architecture/project-graph.xml](docs/architecture/project-graph.xml):

- Component `colorTheme` (type `feature`, file `app/components/theme-select.tsx`).
- Connection from `colorTheme` to the shared layout header, beside `authStatusUI` (layout neighbor, not a dependency on the session DAL).
- Decision dated 2026-11-02: the theme is a per-browser `localStorage` preference applied as the `dark` class on `<html>`, switched with a shadcn Select to the left of `AuthStatus`, and is not stored on `user`.

## Risks / Trade-offs

- [Script runs after paint] → Put it in `<head>` as a blocking inline script, not in `useEffect`.
- [Select highlights "system" for one frame when a choice is saved] → `useSyncExternalStore` updates after hydration; the class script has already painted the right colors.
- [shadcn CLI adds a small dependency or differs from the Radix examples] → Accept the CLI output and match its prop types. Do not hand-merge a Radix file.
- [No JavaScript] → Without the script the class is never set, so the page stays on the light tokens. That is already true today, because the media query was removed when shadcn was initialized.
- [Base UI select value can be null] → Treat an empty change as a no-op and only write `light`, `dark`, or remove the key for system.

## Migration Plan

No schema or data migration. Shipping is the CSS property, the script, the Select, and the header wiring. Rollback is reverting those files; existing tokens and `dark:` classes keep working once the class is absent (pages render light).

## Open Questions

None. Account-level sync is a non-goal, not an open decision.

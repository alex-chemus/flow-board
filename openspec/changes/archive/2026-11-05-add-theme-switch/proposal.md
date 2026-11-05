# Proposal

## Why

The app follows the operating system color scheme only by accident of CSS, and a visitor cannot choose light or dark. shadcn is already initialized with class-based `.dark` tokens, but nothing sets that class, so the dark palette never actually turns on.

## What Changes

- Add a three-way color theme: system (the default), light, and dark. System follows `prefers-color-scheme` and stays selectable after the visitor picks light or dark.
- Persist the choice in this browser's `localStorage` under the key `theme`. No `user` column, cookie, or account sync.
- Apply the resolved theme by toggling the `dark` class on `<html>` before first paint, so a saved dark or light choice does not flash the opposite theme.
- Add a shadcn Select (style `base-vega`, same as the existing button) in the top-right of the shared header, immediately to the left of `AuthStatus`. Options are labeled in Russian: «Системная», «Светлая», «Тёмная».
- Keep the existing shadcn `dark` variant and token blocks. Add `color-scheme` on `:root` and `.dark` so native controls follow the class.

## Capabilities

### New Capabilities
- `color-theme`: choosing and applying a system, light, or dark appearance for the whole app, including signed-out pages.

### Modified Capabilities
- None. `user-auth` covers accounts and sessions only; theme preference is not part of the account.

## Impact

- **UI**: `app/layout.tsx` header gains the select to the left of `AuthStatus`; new client component `app/components/theme-select.tsx`; new `components/ui/select.tsx` from `npx shadcn@latest add select`.
- **CSS**: `app/globals.css` gains `color-scheme` on `:root` and `.dark`. The generated `@custom-variant dark (&:is(.dark *));` and the shadcn token blocks stay as they are. A blocking script in the root layout sets the `dark` class from `localStorage` and the OS preference.
- **Dependencies**: no new runtime package beyond whatever the shadcn CLI pulls for Select on top of the already installed `@base-ui/react`. Do not add `next-themes`. Do not paste a Radix Select source.
- **Schema / auth**: no migration, no server action, no session change. Theme selection is not anchored business logic (not auth, passwords, board access, priority, sharing, or delete-user handling).
- **Docs**: record the decision in `docs/architecture/project-graph.xml` in this same change: theme is a per-browser `localStorage` preference, applied as the `dark` class, switched with a shadcn Select beside `AuthStatus`.

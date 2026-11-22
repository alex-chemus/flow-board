# Design

## Context

See proposal.md for why. Behavior is in `specs/board-access/spec.md`.

`app/layout.tsx` renders a full-width header, then the route. `body` is `min-h-full flex flex-col`, so it grows with its content. `app/(app)/layout.tsx` is a row (`flex min-h-0 flex-1`) with `BoardSidebar` and a content column. The sidebar in `components/board-sidebar/index.tsx` is `w-64` with `overflow-y-auto`. `components/board-sidebar/board-section.tsx` is a heading plus the rows, sized to its content. There is no accordion component. UI components use `@base-ui/react` and the `base-vega` style in `components.json`. Row menus already portal through `components/ui/dropdown-menu.tsx`.

This change does not touch anchored logic. No CONTRACT is added or edited. It adds no table, route, server action, or board-scoped read or write, so `boardAccessCheck` stays as it is.

## Goals / Non-Goals

**Goals:**

- Give the sidebar a definite height under the header, and give each expanded section a definite share of the space under «Создать», so overflow scrolls inside the section.
- Let either section collapse without collapsing the other, with both expanded on a fresh load.

**Non-Goals:**

- Remembering collapsed sections across a reload.
- Moving the header beside the sidebar, or changing headings, empty copy, board order, or row actions.
- A second scrollbar on the sidebar itself.

## Decisions

### 1. Lock the shell to the viewport

`body` becomes `flex h-dvh flex-col overflow-hidden`. The app row stays `flex min-h-0 flex-1`. The content column gains `min-h-0 overflow-y-auto`, so a tall main column scrolls there and the sidebar does not move. The sidebar is `flex h-full min-h-0 w-64 shrink-0 flex-col overflow-hidden`; its own `overflow-y-auto` goes away. «Создать» is `shrink-0`.

Login, register, and not-found stay direct children of `body` with `flex-1`, so they still center in the leftover height.

Alternative considered: `sticky top-0 h-dvh` on the sidebar. Rejected. The sidebar sits under the header, so a full-viewport height would run past the window or slide over the header.

### 2. Equal flex shares, collapsed items shrink away

The two sections live in one accordion with `multiple` and `defaultValue={["owned", "shared"]}`. An item is `flex shrink-0 flex-col`, and `data-open:min-h-0 data-open:flex-1` (`flex-basis: 0`) only while open. Two open items split the free space equally, including an empty «Нет досок». A closed item is only its heading. The other open item then takes the rest. Both closed leaves empty space under the headings.

State is uncontrolled. A reload mounts the sidebar again and both sections open. In-app navigation does not remount the layout, so a collapse survives moving between boards. Nothing is written to storage.

Alternative considered: size each section to its content and give leftover space to the longer one. Rejected. The spec gives both expanded sections an equal share, and a short section must not hand its space to the other while it stays open.

### 3. Accordion from Base UI, with a fill panel

Add `components/ui/accordion.tsx` from the `base-vega` accordion, wrapping `@base-ui/react/accordion`. Icons come from `lucide-react`, same as the other UI files. Do not add `radix-ui`, and do not keep the registry demo's `IconPlaceholder`.

The stock panel animates its height to `--accordion-panel-height`, the full content height, and uses `overflow-hidden`. That height is what makes a long list grow the section. `AccordionContent` gains a `fill` prop used only by the sidebar:

- the panel is `flex min-h-0 flex-1 flex-col overflow-hidden`, without `animate-accordion-down` / `animate-accordion-up`;
- the inner block is `min-h-0 flex-1 overflow-y-auto`, without `h-(--accordion-panel-height)`.

The default accordion, without `fill`, keeps the content-height animation. The trigger header is `shrink-0`. Sidebar triggers override the demo padding and underline: `px-2 py-1.5 text-sm font-medium`, no `hover:underline`.

`BoardSection` becomes the item. Values are `owned` and `shared`. Test ids stay on the item (`owned-section`, `shared-section`) and on the empty text. New ids: `owned-section-trigger`, `shared-section-trigger` on the heading buttons, and `owned-section-list`, `shared-section-list` on the scrolling inner block.

Closed panels unmount. Rename state already lives on the sidebar, so it survives. An open dialog inside a row closes if that section collapses. Row menus stay portaled, so the section's overflow does not clip them.

Alternative considered: override the panel height from the sidebar with parent selectors. Rejected. The stock `className` lands on the inner block, and the height animation stays on the panel.

### 4. Overflow tests measure the list, not the page

`e2e/sidebar-overflow.spec.ts` uses `insertUser`, `insertBoard`, and `signIn` from `e2e/utils/support.ts`. The signed-in user is created in the test, not `admin`. Viewport stays Desktop Chrome. Forty boards is more than the sidebar height at 1280×720, so the overflow does not depend on the exact row height. Shared boards are inserted with another author and a membership for the signed-in user.

Assertions read `scrollHeight`, `clientHeight`, and `getBoundingClientRect()` on `owned-section-list` and `shared-section-list`:

- Only owned boards overflow. That list scrolls, the empty shared list does not, the sidebar's bottom meets the window, and the document does not scroll. The last owned board is outside the list until that list is scrolled, and `window.scrollY` stays 0. «Создать» stays visible.
- Both lists overflow. Scrolling the owned list does not change the shared list's `scrollTop`.
- After `shared-section-trigger` is activated, the shared list is gone, the owned list is taller than before, it still overflows, and the sidebar still ends at the window.

### 5. Record the layout decision

Add decision `d-pin-board-sidebar-1`, dated 2026-11-22, to `docs/architecture/project-graph.xml`. Summary: sidebar sections are equal flex accordion panels that scroll inside themselves; the stock accordion height animation is not used for those panels. No new table, route, or runtime integration. `boardSidebar` already points at `components/board-sidebar/index.tsx`.

## Risks / Trade-offs

- [Locking `body` to the viewport clips any page that still expected the document to scroll] → App pages scroll in the content column. Login, register, and not-found are short and already use `flex-1`.
- [A section scrolls only if every ancestor has a bounded height and `min-h-0`] → The shell, the sidebar, the accordion, the open item, and the fill panel are all in that chain. The overflow tests fail if the list grows instead of scrolling.
- [Collapse is instant, without the content-height animation] → The chevron still toggles. Animating to the content height is what this change is avoiding.
- [Forty rows assume the Desktop Chrome viewport] → The count is larger than the whole sidebar, not a tuned half. A different project viewport would need a larger count.

## Migration Plan

UI only. Revert the layout classes, the accordion, and the sidebar sections together. No data migration.

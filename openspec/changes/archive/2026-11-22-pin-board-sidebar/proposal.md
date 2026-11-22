# Proposal

## Why

The board sidebar is a list that grows with the number of boards, so a long list scrolls the whole page and the two sections cannot be collapsed. A signed-in user needs both sections to stay on screen, each with its own scroll, and to give the open section the full leftover height when the other is collapsed.

## What Changes

- Pin the sidebar to the height of the area under the header. It stays put while the board lists and the main column scroll on their own. The document itself does not grow to fit the lists.
- «Мои доски» and «Общие» become collapsible sections. Both start expanded. Each can be collapsed and expanded on its own. A reload shows both expanded again.
- Expanded sections share the free space under «Создать» equally. A collapsed section keeps only its heading, and the other expanded section takes the remaining space. When both are collapsed, the space under the headings stays empty.
- A section that has more boards than fit scrolls inside itself and does not grow. When both overflow, each has its own scrollbar, and scrolling one does not move the other.
- «Создать» stays above the sections and stays visible. Headings, empty text «Нет досок», board order, and row actions stay as they are.
- Add end-to-end coverage for one overflowing section, both overflowing, and the expanded section growing after the other is collapsed.

## Capabilities

### New Capabilities

None. Collapsing and scrolling are behavior of the sidebar that `board-access` already owns.

### Modified Capabilities

- `board-access`: The sidebar fills the area under the header and does not grow with its lists. «Мои доски» and «Общие» can each be collapsed, share the free space while expanded, and scroll independently when their boards do not fit.

## Impact

- `app/layout.tsx` locks the page shell to the viewport. `app/(app)/layout.tsx` lets the main column scroll on its own. Login, register, and the not-found page stay centered in the remaining height and still have no sidebar.
- `components/board-sidebar/index.tsx` and `components/board-sidebar/board-section.tsx` gain the two collapsible sections. A new `components/ui/accordion.tsx` supplies the control. `@base-ui/react` is already a dependency.
- New test ids mark the section headings and the scrollable lists. `e2e/sidebar-overflow.spec.ts` covers overflow. Existing sidebar tests keep passing because both sections start expanded.
- `docs/architecture/project-graph.xml` records the layout decision. No schema, session, password, or board-access check changes.

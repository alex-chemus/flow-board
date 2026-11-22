# Spec Delta

## ADDED Requirements

### Requirement: Sidebar fills the area under the header
On an authenticated app page the sidebar SHALL fill the area under the header down to the bottom of the window. The document SHALL NOT grow to fit the board lists. «Создать» SHALL stay visible above the sections. Scrolling the main column SHALL leave the sidebar in place.

#### Scenario: A long list does not grow the page
- **WHEN** an authenticated user has more boards than fit in the sidebar
- **THEN** the sidebar reaches the bottom of the window, the page itself does not scroll, and «Создать» stays visible

#### Scenario: The main column scrolls apart from the sidebar
- **WHEN** the main column is taller than the area under the header and the user scrolls it
- **THEN** the sidebar stays in place

### Requirement: Sections start expanded and collapse independently
«Мои доски» and «Общие» SHALL each be collapsible. When the sidebar is first shown, and after a reload, both SHALL be expanded. Collapsing or expanding one SHALL NOT change the other.

#### Scenario: Both sections start expanded
- **WHEN** an authenticated user opens an app page
- **THEN** both «Мои доски» and «Общие» are expanded

#### Scenario: One section collapses alone
- **WHEN** the user collapses «Общие»
- **THEN** «Общие» shows only its heading and «Мои доски» stays expanded

#### Scenario: Reload expands both sections
- **WHEN** the user has collapsed a section and reloads the page
- **THEN** both sections are expanded

### Requirement: Expanded sections share the free space
While both sections are expanded, each SHALL take an equal share of the free space under «Создать». An expanded section with no boards SHALL still take its share and show «Нет досок».

#### Scenario: Both sections are expanded
- **WHEN** both sections are expanded
- **THEN** each occupies the same height of the free space under «Создать»

#### Scenario: An empty section keeps its share
- **WHEN** «Общие» is expanded and the user has no shared boards
- **THEN** it shows «Нет досок» and occupies the same share as «Мои доски»

### Requirement: A collapsed section yields its space
A collapsed section SHALL show only its heading. The other section, while expanded, SHALL take the remaining free space under «Создать». When both sections are collapsed, the space under the headings SHALL stay empty.

#### Scenario: The open section takes the freed space
- **WHEN** the user collapses «Общие» while «Мои доски» stays expanded
- **THEN** «Мои доски» becomes taller and fills the space under «Создать» down to the bottom of the sidebar, aside from the «Общие» heading

#### Scenario: Both sections are collapsed
- **WHEN** the user collapses both sections
- **THEN** only «Создать» and the two headings are shown, and the space below the headings is empty

### Requirement: Each section scrolls its own overflow
When a section's boards do not fit in its space, that section SHALL scroll inside itself and SHALL NOT grow. Scrolling one section SHALL NOT scroll the other section or the page.

#### Scenario: Only one section overflows
- **WHEN** «Мои доски» has more boards than fit and «Общие» does not
- **THEN** «Мои доски» scrolls inside itself, «Общие» does not scroll, and the sidebar does not grow past the window

#### Scenario: Both sections overflow
- **WHEN** both sections have more boards than fit
- **THEN** each section scrolls on its own, and scrolling one leaves the other where it was

#### Scenario: The open section still overflows after the other collapses
- **WHEN** both sections overflow and the user collapses «Общие»
- **THEN** «Мои доски» grows into the freed space, still scrolls inside itself, and the sidebar still ends at the bottom of the window

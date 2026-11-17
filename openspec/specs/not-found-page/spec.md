# not-found-page Specification

## Purpose

Shows a Russian server-rendered page when a visitor opens a path the app does not have, separate from the page used when rendering fails.

## Requirements

### Requirement: Russian not-found page
When a visitor opens a path the app does not have, the system SHALL show «Страница не найдена» and «Такой страницы нет.», and SHALL offer «На главную».

#### Scenario: Unknown path
- **WHEN** a visitor opens a path the app does not have
- **THEN** the visitor sees «Страница не найдена», «Такой страницы нет.», and «На главную»

### Requirement: Not-found has no retry
The not-found page SHALL NOT offer a control that retries the missing path.

#### Scenario: No retry control
- **WHEN** a visitor opens a path the app does not have
- **THEN** the not-found page has no «Повторить» control

### Requirement: Not-found keeps the header
The not-found page SHALL be shown under the site header.

#### Scenario: Header stays
- **WHEN** a visitor opens a path the app does not have
- **THEN** the header is shown and the not-found page is under it

### Requirement: Not-found is its own page
The not-found page SHALL NOT use the render-error page. A failure while rendering a page that exists SHALL NOT show the not-found page.

#### Scenario: Missing path is not the render-error page
- **WHEN** a visitor opens a path the app does not have
- **THEN** the render-error page is not shown

#### Scenario: Render failure is not not-found
- **WHEN** a page the visitor opened fails while rendering
- **THEN** the not-found page is not shown

### Requirement: Home leaves not-found
«На главную» on the not-found page SHALL open the home page.

#### Scenario: Home from not-found
- **WHEN** the visitor activates «На главную» on the not-found page
- **THEN** the home page opens

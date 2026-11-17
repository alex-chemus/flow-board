# render-error-page Specification

## Purpose

Shows a Russian page when a visited page fails to render, and lets the visitor try that part again without exposing the failure text.

## Requirements

### Requirement: Russian render-error page
When a page the visitor opened fails while rendering, the system SHALL show «Не получилось загрузить страницу» and «Попробуйте ещё раз. Если ошибка повторится, обновите страницу.», and SHALL offer «Повторить» and «На главную».

#### Scenario: Failed page shows the fallback
- **WHEN** a page the visitor opened fails while rendering
- **THEN** the visitor sees «Не получилось загрузить страницу», «Попробуйте ещё раз. Если ошибка повторится, обновите страницу.», «Повторить», and «На главную»

### Requirement: Failure text stays hidden
The render-error page SHALL NOT show the failure's message or stack. When the failure has a support code, the page SHALL show that code.

#### Scenario: Internal message is hidden
- **WHEN** a page fails to render with a message that names internal data
- **THEN** that message is not shown on the render-error page

#### Scenario: Support code is shown
- **WHEN** a page fails to render and the failure has a support code
- **THEN** the render-error page shows that code

### Requirement: Retry and home
«Повторить» SHALL render the failed part again. «На главную» SHALL open the home page.

#### Scenario: Retry succeeds
- **WHEN** the visitor activates «Повторить» and the failed part now renders
- **THEN** the render-error page is replaced by that part

#### Scenario: Home leaves the error page
- **WHEN** the visitor activates «На главную» on the render-error page
- **THEN** the home page opens

### Requirement: Authenticated page failure keeps the shell
When the content of an authenticated app page fails while rendering, the system SHALL keep the header and the sidebar, and SHALL show the render-error page in the content area.

#### Scenario: Content area fails
- **WHEN** the content area of an authenticated app page fails while rendering
- **THEN** the header and the sidebar remain, and the render-error page fills the content area

### Requirement: Authenticated shell failure keeps the header
When the authenticated shell fails while preparing the sidebar, the system SHALL keep the header, SHALL NOT show the sidebar, and SHALL show the render-error page under the header.

#### Scenario: Sidebar preparation fails
- **WHEN** preparing the authenticated shell fails
- **THEN** the header remains, the sidebar is not shown, and the render-error page is shown under the header

### Requirement: Signed-out page failure keeps the header
When the login page or the registration page fails while rendering, the system SHALL keep the header and SHALL show the render-error page under it.

#### Scenario: Login page fails
- **WHEN** the login page fails while rendering
- **THEN** the header remains and the render-error page is shown under it

### Requirement: Root chrome failure replaces the document
When the root chrome fails while rendering, the system SHALL replace the whole document with the render-error page, and SHALL apply the visitor's saved color theme on the first paint.

#### Scenario: Header fails
- **WHEN** the root chrome fails while rendering
- **THEN** the header is not shown and the render-error page is the whole document

#### Scenario: Saved dark theme on the replaced document
- **WHEN** the visitor has chosen the dark theme and the root chrome fails
- **THEN** the first painted frame of the render-error page uses the dark theme

### Requirement: Unknown URL is not a render error
An unknown URL SHALL NOT show the render-error page.

#### Scenario: Missing path
- **WHEN** a visitor opens a path the app does not have
- **THEN** the render-error page is not shown

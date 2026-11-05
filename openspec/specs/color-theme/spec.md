# color-theme Specification

## Purpose

Lets a visitor choose a light, dark, or system color theme for the whole app and keep that choice in the browser.

## Requirements

### Requirement: System theme by default
The system SHALL show the operating system's color scheme when this browser has no saved theme choice.

#### Scenario: First visit on a dark operating system
- **WHEN** a visitor opens any page in a browser with no saved theme choice and the operating system uses a dark color scheme
- **THEN** the page is shown in the dark theme

#### Scenario: First visit on a light operating system
- **WHEN** a visitor opens any page in a browser with no saved theme choice and the operating system uses a light color scheme
- **THEN** the page is shown in the light theme

### Requirement: Explicit light and dark themes
The system SHALL let the visitor choose a light theme or a dark theme that remains in effect regardless of the operating system color scheme.

#### Scenario: Light theme while the operating system is dark
- **WHEN** the visitor selects the light theme and the operating system uses a dark color scheme
- **THEN** the page is shown in the light theme

#### Scenario: Dark theme while the operating system is light
- **WHEN** the visitor selects the dark theme and the operating system uses a light color scheme
- **THEN** the page is shown in the dark theme

### Requirement: Return to the system theme
The system SHALL let the visitor return to the operating system's color scheme after choosing light or dark.

#### Scenario: System theme selected again
- **WHEN** the visitor has chosen light or dark and then selects the system theme
- **THEN** the page follows the operating system's current color scheme

### Requirement: Theme persists in the browser
The system SHALL keep the visitor's theme choice across reloads of the same browser.

#### Scenario: Reload after choosing dark
- **WHEN** the visitor selects the dark theme and reloads the page
- **THEN** the page is still shown in the dark theme

### Requirement: Theme is independent of the account
The system SHALL apply the browser's theme choice on signed-in and signed-out pages, and SHALL NOT store the choice on the user account.

#### Scenario: Signed-out pages use the saved theme
- **WHEN** a visitor who has chosen the dark theme opens the login page or the registration page
- **THEN** that page is shown in the dark theme

#### Scenario: Another browser does not inherit the choice
- **WHEN** a visitor chooses the dark theme in one browser and opens the app in another browser that has no saved theme choice
- **THEN** the other browser follows the operating system color scheme

### Requirement: Theme select placement and labels
The system SHALL show one select control in the top-right of every page, immediately to the left of the authentication status, labeled with the accessible name «Цветовая тема», offering exactly the options «Системная», «Светлая», and «Тёмная».

#### Scenario: Signed-out header
- **WHEN** a visitor is not signed in
- **THEN** the select appears to the left of the sign-in and registration links, and its options are «Системная», «Светлая», and «Тёмная»

#### Scenario: Signed-in header
- **WHEN** a visitor is signed in
- **THEN** the select appears to the left of the username and the sign-out control

#### Scenario: Select shows the current choice
- **WHEN** the visitor selects «Тёмная»
- **THEN** the select displays «Тёмная»

### Requirement: System theme tracks operating-system changes
While the system theme is in effect, the system SHALL update the page when the operating system color scheme changes, without a reload. An explicit light or dark choice SHALL ignore that change.

#### Scenario: Operating system switches to dark
- **WHEN** the system theme is in effect and the operating system switches to a dark color scheme
- **THEN** the page switches to the dark theme without a reload

#### Scenario: Explicit light choice ignores the operating system
- **WHEN** the visitor has selected the light theme and the operating system switches to a dark color scheme
- **THEN** the page stays in the light theme

### Requirement: Saved theme is visible on first paint
The system SHALL paint a page that has a saved light or dark choice in that theme, without first showing the opposite theme.

#### Scenario: Saved dark theme
- **WHEN** a visitor with a saved dark choice opens a page
- **THEN** the first painted frame uses the dark theme

### Requirement: Open tabs share the theme choice
The system SHALL apply a theme change made in one tab to other open tabs of the same browser.

#### Scenario: Change in a second tab
- **WHEN** the visitor changes the theme in one tab while another tab of the app is open
- **THEN** the other tab updates to the same theme

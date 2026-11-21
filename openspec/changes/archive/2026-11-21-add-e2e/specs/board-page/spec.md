# Spec Delta

## MODIFIED Requirements

### Requirement: Forbidden is its own page
The forbidden page SHALL NOT be the not-found page or the render-error page. A path the app does not have SHALL NOT show the forbidden page. A signed-out visitor who opens a path the app does not have SHALL be sent to the login page and SHALL NOT see the not-found page.

#### Scenario: Inaccessible board is not a missing page
- **WHEN** a signed-in user opens a board address they cannot access
- **THEN** the not-found page and the render-error page are not shown

#### Scenario: Unknown path is not forbidden
- **WHEN** a visitor opens a path the app does not have
- **THEN** the forbidden page is not shown

#### Scenario: Signed-in unknown path is not forbidden
- **WHEN** a signed-in user opens a path the app does not have
- **THEN** the forbidden page is not shown and the not-found page is shown

#### Scenario: Signed-out unknown path is not forbidden
- **WHEN** a signed-out visitor opens a path the app does not have
- **THEN** the login page opens, and neither the forbidden page nor the not-found page is shown

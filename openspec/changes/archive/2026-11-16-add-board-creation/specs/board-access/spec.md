# Spec Delta

## REMOVED Requirements

### Requirement: Inert create control
**Reason**: «Создать» opens the board creation dialog instead of doing nothing.
**Migration**: Activating «Создать» opens the dialog specified by `board-creation`. No board is created until that dialog is confirmed.

## ADDED Requirements

### Requirement: Create control opens the dialog
The sidebar SHALL show a «Создать» control above the board lists. Activating it SHALL open the creation dialog and SHALL NOT by itself create a board, change access, or navigate.

#### Scenario: Create opens the dialog
- **WHEN** an authenticated user activates «Создать»
- **THEN** the creation dialog opens, no board is created, and the page stays where it is

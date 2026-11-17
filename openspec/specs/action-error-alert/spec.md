# action-error-alert Specification

## Purpose

Keeps a visitor on the current form when a server action fails, and shows an action-level refusal in an alert instead of leaving the form blank or replacing the page.

## Requirements

### Requirement: Action-level refusal is an alert
A refusal from login, registration, board creation, board deletion, leaving a board, or removing a member SHALL be shown in an alert on that form or dialog, and that form or dialog SHALL stay open.

#### Scenario: Login refusal
- **WHEN** a visitor submits login and the server refuses it
- **THEN** the login form stays open and shows the refusal in an alert

#### Scenario: Registration refusal
- **WHEN** a visitor submits registration and the server refuses it
- **THEN** the registration form stays open and shows the refusal in an alert

#### Scenario: Create refusal
- **WHEN** the user confirms board creation and the server refuses it
- **THEN** the creation dialog stays open and shows the refusal in an alert

#### Scenario: Delete refusal
- **WHEN** the author confirms deletion and the server refuses it
- **THEN** the delete warning stays open and shows the refusal in an alert

#### Scenario: Leave refusal
- **WHEN** a member confirms leaving a board and the server refuses it
- **THEN** the leave warning stays open and shows the refusal in an alert

#### Scenario: Remove member refusal
- **WHEN** the author removes a member and the server refuses it
- **THEN** the access dialog stays open and shows the refusal in an alert

### Requirement: Field refusal stays under the field
A refusal tied to one field, including a username being added and a board title being renamed, SHALL be shown under that field and SHALL NOT be shown in an alert.

#### Scenario: Unknown username while sharing
- **WHEN** the author submits a username that matches no account in «Управление доступом»
- **THEN** the dialog reports that under the username field and does not show an alert for it

#### Scenario: Rename refusal
- **WHEN** the author confirms a rename and the server refuses it
- **THEN** the rename field stays open and the refusal is shown under the field

### Requirement: Typing validation stays under the field
A validation message shown while the visitor edits a field SHALL stay under that field and SHALL NOT be replaced by an action alert.

#### Scenario: Empty login submit
- **WHEN** a visitor submits login with an empty required field
- **THEN** that field shows its validation message under the field and no action alert is shown

### Requirement: Thrown action uses the same place
When login, registration, board creation, deletion, leaving, removing a member, sharing, renaming, or looking up a username throws, the system SHALL keep that form or dialog open and SHALL show «Не удалось выполнить действие. Попробуйте ещё раз.» in the place that action uses for a refusal. The thrown message SHALL NOT be shown.

#### Scenario: Create throws
- **WHEN** confirming board creation throws
- **THEN** the creation dialog stays open and an alert shows «Не удалось выполнить действие. Попробуйте ещё раз.»

#### Scenario: Rename throws
- **WHEN** confirming a rename throws
- **THEN** the rename field stays open and «Не удалось выполнить действие. Попробуйте ещё раз.» is shown under the field

#### Scenario: Thrown message is hidden
- **WHEN** an action throws with a message that names internal data
- **THEN** that message is not shown

### Requirement: Requested navigation still happens
When an action requests a redirect, the system SHALL follow that redirect and SHALL NOT show the generic failure sentence instead.

#### Scenario: Successful login leaves the form
- **WHEN** a visitor submits a valid login
- **THEN** the visitor is taken to the home page and «Не удалось выполнить действие. Попробуйте ещё раз.» is not shown

#### Scenario: Signed-out mutation goes to login
- **WHEN** a board action is attempted without a session
- **THEN** the visitor is taken to the login page and «Не удалось выполнить действие. Попробуйте ещё раз.» is not shown

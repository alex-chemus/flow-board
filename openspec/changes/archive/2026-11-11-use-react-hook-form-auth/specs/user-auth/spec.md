# Spec Delta

## ADDED Requirements

### Requirement: Field Validation While Typing
The login and registration forms SHALL validate a field as the visitor changes it, and SHALL show that field's validation message without showing messages for fields the visitor has not yet changed.

#### Scenario: Edited field shows its error
- **WHEN** a visitor changes one field on the login or registration form to a value that fails that field's rules
- **THEN** the form shows that field's Russian validation message and does not show validation messages for fields the visitor has not changed

#### Scenario: Corrected field clears its error
- **WHEN** a visitor changes a field that is showing a validation message to a value that satisfies that field's rules
- **THEN** that field's validation message is no longer shown

### Requirement: Whole-Form Validation Before Submit
On submit, the login and registration forms SHALL validate every field, and SHALL NOT send the submission to the server while any field fails validation.

#### Scenario: Empty submit shows every required field
- **WHEN** a visitor submits the login or registration form with required fields left empty
- **THEN** every empty required field shows its Russian validation message, the browser's native required-field tooltip does not replace that message, and no login or registration request reaches the server

#### Scenario: Invalid registration does not reach the server
- **WHEN** a visitor submits registration with a password that is shorter than 8 characters, lacks an uppercase letter, lacks a digit, or does not match its confirmation
- **THEN** the form shows the corresponding Russian validation message and does not create an account

#### Scenario: Valid form still reaches the server
- **WHEN** a visitor submits a login or registration form whose every field satisfies the client rules
- **THEN** the form sends the submission to the server, which remains responsible for accepting or rejecting it

### Requirement: Password Mismatch Stays Current
On the registration form, the password-mismatch message SHALL reflect the current password and confirmation as soon as either value changes after the confirmation has been entered.

#### Scenario: Confirmation mismatch appears while typing
- **WHEN** a visitor has entered a password and then types a different confirmation
- **THEN** the confirmation field shows that the passwords do not match, and no account is created

#### Scenario: Editing the password refreshes the mismatch
- **WHEN** the confirmation already has a value and the visitor then changes the password so the two values either match or stop matching
- **THEN** the mismatch message appears or disappears to match the current pair, without waiting for another submit

# User Auth Specification

## Purpose

Lets a person create an account, sign in, and stay recognized as the same user across requests, so the rest of Flow Board can be scoped to "the current user."

## Requirements

### Requirement: User Registration
The system SHALL let an unauthenticated visitor create a new account by submitting a username and password.

#### Scenario: Successful registration
- **WHEN** a visitor submits a username that is not already taken and a password meeting the password strength rules
- **THEN** the system creates a new user account with that username and a securely hashed password, and does not store or return the plaintext password

#### Scenario: Duplicate username rejected
- **WHEN** a visitor submits a username that already belongs to an existing account
- **THEN** the system rejects the registration without creating a new account or modifying the existing one

### Requirement: Password Strength Validation
The system SHALL require new passwords to be at least 8 characters long and contain at least one uppercase letter and at least one digit.

#### Scenario: Password too short
- **WHEN** a visitor submits a password shorter than 8 characters
- **THEN** the system rejects the registration and does not create an account

#### Scenario: Password missing required character classes
- **WHEN** a visitor submits a password of sufficient length but with no uppercase letter, or with no digit
- **THEN** the system rejects the registration and does not create an account

### Requirement: User Login
The system SHALL let a visitor authenticate with an existing account's username and password and, on success, establish an authenticated session.

#### Scenario: Successful login
- **WHEN** a visitor submits a username and password that match an existing account
- **THEN** the system establishes an authenticated session for that account and the visitor's subsequent requests are recognized as that user

#### Scenario: Invalid credentials rejected
- **WHEN** a visitor submits a username that does not exist, or a password that does not match the existing account
- **THEN** the system rejects the login, does not establish a session, and does not reveal whether the failure was due to an unknown username or an incorrect password

### Requirement: Session Expiration
An authenticated session SHALL remain valid for 7 days from the moment it is issued, and SHALL NOT be automatically extended by ongoing activity.

#### Scenario: Session valid within lifetime
- **WHEN** a request is made using a session that was issued fewer than 7 days ago
- **THEN** the request is treated as authenticated as the session's user

#### Scenario: Session expired
- **WHEN** a request is made using a session that was issued 7 or more days ago
- **THEN** the request is treated as unauthenticated, regardless of how recently the session was last used

### Requirement: Session Integrity Verification
Every server-side action or page that reads or writes data on behalf of a user SHALL verify that the request's session is authentic and unexpired before treating the request as authenticated, independent of any earlier routing-level check.

#### Scenario: Tampered or forged session rejected
- **WHEN** a request presents a session credential that has been altered or was not issued by the system
- **THEN** the request is treated as unauthenticated, even if a routing-level check had already allowed the request through

#### Scenario: Missing session treated as unauthenticated
- **WHEN** a request presents no session credential at all
- **THEN** the request is treated as unauthenticated

### Requirement: Logout
The system SHALL let an authenticated user end their current browser session on demand.

#### Scenario: Logout ends the current session
- **WHEN** an authenticated user requests to log out
- **THEN** subsequent requests from that same browser are treated as unauthenticated

#### Scenario: Logout does not revoke other copies of the session
- **WHEN** an authenticated user's session credential also exists on another browser or client (e.g. copied before logout) and that user logs out on the original browser
- **THEN** the copied session credential on the other client continues to be treated as authenticated until it reaches its own expiration (the system does not maintain a server-side record of issued sessions to revoke individually)

### Requirement: Password Confirmation on Registration
The system SHALL require a visitor registering a new account to enter their chosen password twice, and SHALL reject the registration if the two entries do not match.

#### Scenario: Mismatched confirmation rejected
- **WHEN** a visitor submits a registration where the password and its confirmation do not match
- **THEN** the system rejects the registration and does not create an account

#### Scenario: Matching confirmation accepted
- **WHEN** a visitor submits a registration where the password and its confirmation match (and the password otherwise satisfies the password strength rules)
- **THEN** the system proceeds with registration as normal

### Requirement: Authenticated User Display
Wherever the system displays who is currently signed in, it SHALL show the user's username rather than an internal identifier.

#### Scenario: Authenticated user sees their own username
- **WHEN** an authenticated user views any page that displays their identity (e.g. the site header)
- **THEN** their username is shown, not their numeric user id

### Requirement: Russian-Language Authentication UI
The system SHALL present the registration page, login page, and authentication status UI (labels, buttons, and messages, including validation and error messages) in Russian.

#### Scenario: Registration and login pages render in Russian
- **WHEN** a visitor opens the registration or login page
- **THEN** all labels, buttons, hints, and error messages on that page are displayed in Russian

### Requirement: Protected Route Access Gating
The system SHALL prevent unauthenticated visitors from reaching routes that require an authenticated user, redirecting them to the login page instead.

#### Scenario: Unauthenticated visitor redirected
- **WHEN** a visitor with no valid session requests a route that requires authentication
- **THEN** the system redirects the visitor to the login page instead of rendering the requested route

#### Scenario: Authenticated user allowed through
- **WHEN** a visitor with a currently valid session requests a route that requires authentication
- **THEN** the system allows the request to proceed to that route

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

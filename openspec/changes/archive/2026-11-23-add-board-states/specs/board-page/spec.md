# Spec Delta

## REMOVED Requirements

### Requirement: Empty board body
**Reason**: The area under the board header now shows the board's state columns.
**Migration**: The added requirement Board body shows states replaces it. Column order, width, scrolling, and adding a state are specified by board-states.

## ADDED Requirements

### Requirement: Board body shows states
The area under the board header SHALL show that board's state columns and SHALL NOT show tasks or tags. A board with no states SHALL show no columns in that area.

#### Scenario: Open board has no states
- **WHEN** a signed-in user opens a board they can access and that board has no states
- **THEN** the area under the board header shows no columns, tasks, or tags

#### Scenario: Open board has states
- **WHEN** a signed-in user opens a board they can access and that board has states
- **THEN** the area under the board header shows those state columns and shows no tasks or tags

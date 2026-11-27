# Spec Delta

## MODIFIED Requirements

### Requirement: Board body shows states
The area under the board header SHALL show that board's state columns. Tasks in those columns are specified by board-tasks. Tags on those tasks are specified by board-tags. The area SHALL NOT show a tag strip of its own. A board with no states SHALL show no columns in that area.

#### Scenario: Open board has no states
- **WHEN** a signed-in user opens a board they can access and that board has no states
- **THEN** the area under the board header shows no columns and no tags

#### Scenario: Open board has states
- **WHEN** a signed-in user opens a board they can access and that board has states
- **THEN** the area under the board header shows those state columns and shows no tag strip of its own

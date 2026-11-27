# Spec Delta

## MODIFIED Requirements

### Requirement: State columns
The area under the board header SHALL show one column for each state of that board, ordered by ascending integer value. Each column SHALL show that state's title at the top and SHALL have the same fixed width. A column SHALL NOT grow or shrink to fill the row. The column body SHALL show that state's tasks, as specified by board-tasks. Tags on those tasks are specified by board-tags. The column SHALL NOT show a tag strip of its own.

#### Scenario: Columns follow value
- **WHEN** a signed-in user opens an accessible board whose states have values 1 and 2
- **THEN** the column titled with value 1 is left of the column titled with value 2, each title is at the top of its column, and neither column shows a tag strip of its own

#### Scenario: No states
- **WHEN** a signed-in user opens an accessible board that has no states
- **THEN** that area shows no columns

#### Scenario: Member sees the same columns
- **WHEN** a member who did not author the board opens it
- **THEN** that member sees the same columns, in the same order, as the author

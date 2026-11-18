# Spec Delta

## MODIFIED Requirements

### Requirement: Creation adds no board content
Creating a board SHALL NOT create columns, tasks, tags, or comments. A successful create SHALL open that new board's page.

#### Scenario: Empty board, same page
- **WHEN** the user creates a board
- **THEN** that board has no columns, tasks, tags, or comments, its page opens, and its row under «Мои доски» is highlighted

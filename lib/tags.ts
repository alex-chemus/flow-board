export type TagDraft = {
  selectedIds: number[];
  newTags: { title: string; color: string }[];
  colorUpdates: { id: number; color: string }[];
};

const TAG_COLOR_PATTERN = /^hsl\((\d{1,3}), 100%, 50%\)$/;

export function tagColor(hue: number): string {
  return `hsl(${hue}, 100%, 50%)`;
}

export function randomTagColor(): string {
  return tagColor(Math.floor(Math.random() * 360));
}

export function hueOf(color: string): number | null {
  const match = TAG_COLOR_PATTERN.exec(color);
  if (!match) {
    return null;
  }
  const hue = Number(match[1]);
  return hue <= 359 && color === tagColor(hue) ? hue : null;
}

export function isTagColor(value: unknown): value is string {
  return typeof value === "string" && hueOf(value) !== null;
}

// The form's tag state. Nothing here is saved until the form submits.
export type TagEditorValue = {
  selectedIds: number[];
  drafts: { title: string; color: string }[];
  colorUpdates: Record<number, string>;
};

export function emptyTagEditorValue(selectedIds: number[]): TagEditorValue {
  return { selectedIds, drafts: [], colorUpdates: {} };
}

// Builds the server draft. A color change is sent only when it differs from the stored color.
export function toTagDraft(catalog: { id: number; color: string }[], value: TagEditorValue): TagDraft {
  const stored = new Map(catalog.map((item) => [item.id, item.color]));
  const colorUpdates = Object.entries(value.colorUpdates)
    .map(([id, color]) => ({ id: Number(id), color }))
    .filter((item) => stored.has(item.id) && stored.get(item.id) !== item.color);
  return {
    selectedIds: value.selectedIds,
    newTags: value.drafts.map((item) => ({ title: item.title, color: item.color })),
    colorUpdates,
  };
}

export function tagChipStyle(color: string): { borderColor: string; backgroundColor: string } {
  const hue = hueOf(color) ?? 0;
  return {
    borderColor: tagColor(hue),
    backgroundColor: `hsl(${hue} 100% 50% / 0.2)`,
  };
}

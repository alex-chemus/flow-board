"use client";

import { useState } from "react";
import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { CheckIcon, XIcon } from "lucide-react";
import { TagColorButton } from "@/components/task-tags/tag-color-button";
import { randomTagColor, tagChipStyle, type TagEditorValue } from "@/lib/tags";
import type { BoardTag } from "@/lib/board-access";

// Keys: "id:<tag.id>" for a tag already on the board, "draft:<title>" for a tag added in
// this form, and "new:<title>" for the option that would add a new title.
function keyOfTag(tag: BoardTag): string {
  return `id:${tag.id}`;
}

function keyOfDraft(title: string): string {
  return `draft:${title}`;
}

function titleOfKey(key: string): string {
  return key.slice(key.indexOf(":") + 1);
}

// Keys from the combobox become the new form state. Drafts keep their color across renders.
function applyKeys(value: TagEditorValue, keys: string[]): TagEditorValue {
  const selectedIds = keys
    .filter((key) => key.startsWith("id:"))
    .map((key) => Number(titleOfKey(key)));
  const drafts: { title: string; color: string }[] = [];
  for (const key of keys) {
    if (key.startsWith("draft:") || key.startsWith("new:")) {
      const title = titleOfKey(key);
      if (drafts.some((item) => item.title === title)) {
        continue;
      }
      const existing = value.drafts.find((item) => item.title === title);
      drafts.push(existing ?? { title, color: randomTagColor() });
    }
  }
  return { ...value, selectedIds, drafts };
}

export function TagEditor({
  catalog,
  value,
  onChange,
}: {
  catalog: BoardTag[];
  value: TagEditorValue;
  onChange: (next: TagEditorValue) => void;
}) {
  const [query, setQuery] = useState("");

  const byId = new Map(catalog.map((tag) => [tag.id, tag]));
  const selectedKeys = [
    ...value.selectedIds.map((id) => `id:${id}`),
    ...value.drafts.map((item) => keyOfDraft(item.title)),
  ];

  function colorOfKey(key: string): string {
    if (key.startsWith("id:")) {
      const id = Number(titleOfKey(key));
      return value.colorUpdates[id] ?? byId.get(id)?.color ?? "";
    }
    return (
      value.drafts.find((item) => keyOfDraft(item.title) === key)?.color ?? ""
    );
  }

  function labelOfKey(key: string): string {
    if (key.startsWith("id:")) {
      return byId.get(Number(titleOfKey(key)))?.title ?? "";
    }
    return titleOfKey(key);
  }

  function setColor(key: string, color: string) {
    if (key.startsWith("id:")) {
      const id = Number(titleOfKey(key));
      onChange({
        ...value,
        colorUpdates: { ...value.colorUpdates, [id]: color },
      });
      return;
    }
    const title = titleOfKey(key);
    onChange({
      ...value,
      drafts: value.drafts.map((item) =>
        item.title === title ? { ...item, color } : item,
      ),
    });
  }

  // Exact title match first, so Enter picks the existing tag. Case-sensitive, trimmed.
  const trimmed = query.trim();
  const exactCatalog = catalog.find((tag) => tag.title === trimmed);
  const exactDraft = value.drafts.find((item) => item.title === trimmed);
  const lowered = trimmed.toLocaleLowerCase();
  const matches = (title: string) =>
    lowered === "" || title.toLocaleLowerCase().includes(lowered);

  const itemKeys: string[] = [];
  if (trimmed) {
    if (exactCatalog) {
      itemKeys.push(keyOfTag(exactCatalog));
    } else if (exactDraft) {
      itemKeys.push(keyOfDraft(exactDraft.title));
    } else {
      itemKeys.push(`new:${trimmed}`);
    }
  }
  for (const tag of catalog) {
    const key = keyOfTag(tag);
    if (!itemKeys.includes(key) && matches(tag.title)) {
      itemKeys.push(key);
    }
  }
  for (const item of value.drafts) {
    const key = keyOfDraft(item.title);
    if (!itemKeys.includes(key) && matches(item.title)) {
      itemKeys.push(key);
    }
  }

  return (
    <ComboboxPrimitive.Root
      multiple
      items={itemKeys}
      filter={null}
      value={selectedKeys}
      onInputValueChange={(next) => setQuery(next)}
      onValueChange={(keys) => {
        onChange(applyKeys(value, keys));
        setQuery("");
      }}
      itemToStringLabel={labelOfKey}
      autoHighlight
    >
      <ComboboxPrimitive.Chips
        data-testid="task-tags"
        className="flex min-h-9 flex-wrap items-center gap-1 rounded-md border border-zinc-300 px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
      >
        <ComboboxPrimitive.Value>
          {(keys: string[]) =>
            keys.map((key) => (
              <ComboboxPrimitive.Chip
                key={key}
                data-testid="task-tag"
                style={tagChipStyle(colorOfKey(key))}
                className="inline-flex max-w-full items-center gap-1 rounded-xl border px-1.5 py-0.5 text-xs text-zinc-900 dark:text-zinc-100"
              >
                <span className="truncate">{labelOfKey(key)}</span>
                {key.startsWith("new:") ? null : (
                  <TagColorButton
                    color={colorOfKey(key)}
                    onColorChange={(color) => setColor(key, color)}
                  />
                )}
                <ComboboxPrimitive.ChipRemove
                  aria-label="Убрать тег"
                  className="inline-flex"
                >
                  <XIcon className="size-3 cursor-pointer" />
                </ComboboxPrimitive.ChipRemove>
              </ComboboxPrimitive.Chip>
            ))
          }
        </ComboboxPrimitive.Value>
        <ComboboxPrimitive.Input
          aria-label="Теги"
          data-testid="tag-input"
          placeholder="Добавить тег"
          className="min-w-24 flex-1 bg-transparent px-1 py-0.5 text-sm outline-none"
        />
      </ComboboxPrimitive.Chips>
      <ComboboxPrimitive.Portal>
        <ComboboxPrimitive.Positioner sideOffset={4} className="z-50">
          <ComboboxPrimitive.Popup className="max-h-60 w-(--anchor-width) min-w-48 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-1 shadow-md dark:border-zinc-800 dark:bg-zinc-950">
            {itemKeys.length === 0 ? (
              <p className="px-2 py-1.5 text-sm text-zinc-500">Нет тегов</p>
            ) : null}
            <ComboboxPrimitive.List>
              {itemKeys.map((key) => {
                const isNew = key.startsWith("new:");
                return (
                  <ComboboxPrimitive.Item
                    key={key}
                    value={key}
                    data-testid={isNew ? "tag-option-new" : "tag-option"}
                    className="flex cursor-default items-center gap-2 rounded-xl px-2 py-1.5 text-sm data-highlighted:bg-zinc-100 dark:data-highlighted:bg-zinc-900"
                  >
                    <ComboboxPrimitive.ItemIndicator className="size-3.5 shrink-0">
                      <CheckIcon className="size-3.5" />
                    </ComboboxPrimitive.ItemIndicator>
                    <span className="min-w-0 flex-1 truncate">
                      {isNew ? `Создать «${titleOfKey(key)}»` : labelOfKey(key)}
                    </span>
                    {isNew ? null : (
                      <TagColorButton
                        color={colorOfKey(key)}
                        onColorChange={(color) => setColor(key, color)}
                      />
                    )}
                  </ComboboxPrimitive.Item>
                );
              })}
            </ComboboxPrimitive.List>
          </ComboboxPrimitive.Popup>
        </ComboboxPrimitive.Positioner>
      </ComboboxPrimitive.Portal>
    </ComboboxPrimitive.Root>
  );
}

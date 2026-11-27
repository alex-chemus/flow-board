"use client";

import { Popover } from "@base-ui/react/popover";
import { PaintBucketIcon } from "lucide-react";
import { HueWheel } from "@/components/task-tags/hue-wheel";

// Opens the hue wheel for one tag. Clicks inside the wheel never reach the surrounding
// chip or list row, because the wheel is rendered inside a span that stops click events.
export function TagColorButton({
  color,
  onColorChange,
}: {
  color: string;
  onColorChange: (color: string) => void;
}) {
  return (
    <span onClick={(event) => event.stopPropagation()} className="inline-flex">
      <Popover.Root>
        <Popover.Trigger
          type="button"
          aria-label="Цвет"
          data-testid="tag-color"
          className="inline-flex size-5 items-center justify-center rounded cursor-pointer text-zinc-600 dark:text-zinc-300"
        >
          <PaintBucketIcon className="size-3.5" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner sideOffset={6} className="z-50">
            <Popover.Popup className="rounded-md border border-zinc-200 bg-white p-3 shadow-md dark:border-zinc-800 dark:bg-zinc-950">
              <HueWheel color={color} onChange={onColorChange} />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </span>
  );
}

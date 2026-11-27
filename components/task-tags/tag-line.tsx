"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { TagChip, type ChipTag } from "@/components/task-tags/tag-chip";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CircleQuestionMarkIcon } from "lucide-react";

// Tags wrap onto at most this many lines inside the card.
const TAG_ROWS = 2;

// Chips under the assignee, wrapped onto at most TAG_ROWS lines. When some chips do not fit,
// a trailing "…" shows every tag of the task, each in its color, in a tooltip.
export function TagLine({ tags }: { tags: ChipTag[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const update = () => {
      const firstChip = element.firstElementChild as HTMLElement | null;
      if (!firstChip) {
        return;
      }
      // Cap the height at TAG_ROWS chip rows. Chips in later rows are clipped by overflow-hidden.
      // The style is set directly so the height does not depend on a React render.
      const rowGap = parseFloat(getComputedStyle(element).rowGap) || 0;
      element.style.maxHeight = `${TAG_ROWS * firstChip.offsetHeight + (TAG_ROWS - 1) * rowGap}px`;
      setOverflowing(element.scrollHeight > element.clientHeight + 1);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [tags]);

  return (
    <div className="flex min-w-0 items-center gap-1">
      <div
        ref={ref}
        data-testid="task-card-tags"
        className="flex min-w-0 flex-1 flex-wrap gap-1 overflow-hidden"
      >
        {tags.map((tag) => (
          <TagChip key={tag.id} tag={tag} />
        ))}
      </div>
      {overflowing ? (
        <TooltipProvider delay={0}>
          <Tooltip>
            <TooltipTrigger
              render={
                <span
                  data-testid="task-tags-more"
                  className="shrink-0 px-0.5 text-xs leading-none text-zinc-400"
                />
              }
            >
              <CircleQuestionMarkIcon className="size-4" />
            </TooltipTrigger>
            <TooltipContent
              className="max-w-xs"
              reverseColors
              data-testid="task-tags-tooltip"
            >
              <div className="flex flex-wrap gap-1">
                {tags.map((tag) => (
                  <TagChip key={tag.id} tag={tag} titleTooltip={false} />
                ))}
              </div>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : null}
    </div>
  );
}

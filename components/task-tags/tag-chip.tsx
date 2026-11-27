import { cn } from "@/lib/utils";
import { tagChipStyle } from "@/lib/tags";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export type ChipTag = { id: number; title: string; color: string };

// Every chip shows its full title in a tooltip. The title is cut with truncate inside the chip
// when the chip is narrower than its container. titleTooltip is off only where every full
// title is already listed, such as the overflow tooltip of the card.
export function TagChip({
  tag,
  className,
  titleTooltip = true,
}: {
  tag: ChipTag;
  className?: string;
  titleTooltip?: boolean;
}) {
  const chip = (
    <span
      data-testid="task-tag"
      style={tagChipStyle(tag.color)}
      className={cn(
        "inline-flex max-w-full items-center rounded-xl border px-1.5 py-0.5 text-xs text-zinc-900 dark:text-zinc-100 h-min",
        className,
      )}
    >
      <span className="truncate">{tag.title}</span>
    </span>
  );

  if (!titleTooltip) {
    return chip;
  }

  return (
    <TooltipProvider delay={0}>
      <Tooltip>
        <TooltipTrigger render={chip} />
        <TooltipContent className="max-w-xs break-all" data-testid="task-tag-title">
          {tag.title}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function TagChipList({ tags }: { tags: ChipTag[] }) {
  return (
    <div
      data-testid="task-view-tags"
      className="flex flex-wrap gap-1 justify-start align-baseline content-start"
    >
      {tags.map((tag) => (
        <TagChip key={tag.id} tag={tag} />
      ))}
    </div>
  );
}

ALTER TABLE "state" ALTER COLUMN "value" TYPE integer USING "value"::integer;--> statement-breakpoint
ALTER TABLE "state" ADD CONSTRAINT "state_board_title" UNIQUE("board","title");--> statement-breakpoint
ALTER TABLE "state" ADD CONSTRAINT "state_board_value" UNIQUE("board","value");
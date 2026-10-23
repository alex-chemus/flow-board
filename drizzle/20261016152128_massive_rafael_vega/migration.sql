ALTER TABLE "board" ALTER COLUMN "author" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "comment" ALTER COLUMN "author" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "task" ALTER COLUMN "author" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "board" DROP CONSTRAINT "board_author_user_id_fkey", ADD CONSTRAINT "board_author_user_id_fkey" FOREIGN KEY ("author") REFERENCES "user"("id") ON DELETE SET DEFAULT;--> statement-breakpoint
ALTER TABLE "comment" DROP CONSTRAINT "comment_author_user_id_fkey", ADD CONSTRAINT "comment_author_user_id_fkey" FOREIGN KEY ("author") REFERENCES "user"("id") ON DELETE SET DEFAULT;--> statement-breakpoint
ALTER TABLE "task" DROP CONSTRAINT "task_author_user_id_fkey", ADD CONSTRAINT "task_author_user_id_fkey" FOREIGN KEY ("author") REFERENCES "user"("id") ON DELETE SET DEFAULT;
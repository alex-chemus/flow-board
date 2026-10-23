CREATE TABLE "board" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "board_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"title" varchar,
	"created_at" timestamp DEFAULT now(),
	"author" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "board_x_user" (
	"user_id" integer,
	"board" integer,
	CONSTRAINT "board_x_user_pkey" PRIMARY KEY("user_id","board")
);
--> statement-breakpoint
CREATE TABLE "comment" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "comment_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"text" varchar NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp,
	"author" integer NOT NULL,
	"task" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "state" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "state_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"title" varchar NOT NULL,
	"value" varchar NOT NULL,
	"board" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tag" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "tag_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"title" varchar NOT NULL,
	"color" varchar NOT NULL,
	"board" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "task_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"title" varchar NOT NULL,
	"description" varchar,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp,
	"priority" integer NOT NULL,
	"board" integer NOT NULL,
	"state" integer NOT NULL,
	"author" integer NOT NULL,
	CONSTRAINT "priority_constraint" UNIQUE("board","state","priority")
);
--> statement-breakpoint
CREATE TABLE "task_x_tag" (
	"task" integer,
	"tag" integer,
	CONSTRAINT "task_x_tag_pkey" PRIMARY KEY("task","tag")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "user_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"username" varchar(20) NOT NULL,
	"password" varchar(20) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "board" ADD CONSTRAINT "board_author_user_id_fkey" FOREIGN KEY ("author") REFERENCES "user"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "board_x_user" ADD CONSTRAINT "board_x_user_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "board_x_user" ADD CONSTRAINT "board_x_user_board_board_id_fkey" FOREIGN KEY ("board") REFERENCES "board"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "comment" ADD CONSTRAINT "comment_author_user_id_fkey" FOREIGN KEY ("author") REFERENCES "user"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "comment" ADD CONSTRAINT "comment_task_task_id_fkey" FOREIGN KEY ("task") REFERENCES "task"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "state" ADD CONSTRAINT "state_board_board_id_fkey" FOREIGN KEY ("board") REFERENCES "board"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "tag" ADD CONSTRAINT "tag_board_board_id_fkey" FOREIGN KEY ("board") REFERENCES "board"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_board_board_id_fkey" FOREIGN KEY ("board") REFERENCES "board"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_state_state_id_fkey" FOREIGN KEY ("state") REFERENCES "state"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_author_user_id_fkey" FOREIGN KEY ("author") REFERENCES "user"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "task_x_tag" ADD CONSTRAINT "task_x_tag_task_task_id_fkey" FOREIGN KEY ("task") REFERENCES "task"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "task_x_tag" ADD CONSTRAINT "task_x_tag_tag_tag_id_fkey" FOREIGN KEY ("tag") REFERENCES "tag"("id") ON DELETE CASCADE;
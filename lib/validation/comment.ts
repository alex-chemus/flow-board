import { z } from "zod";
import { BLANK_COMMENT } from "@/lib/constants/messages";

/**
 * Client-side check for the task comment field. The comment actions in
 * app/actions/comments.ts trim and re-check the text on the server, which stays the
 * boundary that can be trusted.
 */
export const commentFormSchema = z.object({
  text: z.string().trim().min(1, BLANK_COMMENT),
});

export type CommentForm = z.infer<typeof commentFormSchema>;

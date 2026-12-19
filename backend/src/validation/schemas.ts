import { MAX_PROMPT_LENGTH } from "@creatorflow/shared";
import { z } from "zod";

const commandId = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, underscores, or hyphens.");

const resourceId = z.string().min(1).max(500);

export const createConversationSchema = z
  .object({
    title: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const submitMessageSchema = z
  .object({
    commandId,
    content: z.string().trim().min(1).max(MAX_PROMPT_LENGTH),
    refineArtifactId: resourceId.nullable().default(null),
  })
  .strict();

const answerSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("answers"),
      answers: z
        .array(
          z
            .object({
              questionId: z.string().min(1),
              selectedOptionIds: z.array(z.string().min(1)).max(20),
              text: z.string().max(2_000).optional(),
            })
            .strict(),
        )
        .min(1)
        .max(20),
    })
    .strict(),
  z
    .object({
      kind: z.literal("approval"),
      decision: z.enum(["approve", "reject"]),
    })
    .strict(),
]);

export const answerSubmissionSchema = z
  .object({
    commandId,
    inputRequestId: resourceId,
    answer: answerSchema,
  })
  .strict();

export const cancelResponseSchema = z
  .object({
    commandId,
  })
  .strict();

export const settingsSchema = z
  .object({
    defaultAspectRatio: z.enum(["auto", "1:1", "16:9", "9:16", "4:3", "3:4"]),
    creativeDirection: z.boolean(),
    reduceMotion: z.boolean(),
  })
  .strict();

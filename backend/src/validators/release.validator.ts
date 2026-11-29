import { z } from 'zod';
import { VALID_CHECKLIST_STEP_IDS } from '../constants/checklistSteps.js';
import { badUserInput } from '../utils/errors.js';

export const uuidSchema = z
  .string({ required_error: 'ID is required.' })
  .uuid('Invalid release ID format. Expected a valid UUID.');

export const releaseNameSchema = z
  .string({ required_error: 'Release name is required.' })
  .trim()
  .min(1, 'Release name cannot be empty.')
  .max(150, 'Release name must be at most 150 characters.');

export const releaseDateSchema = z.preprocess(
  (value) => {
    if (value instanceof Date) {
      return value;
    }
    if (typeof value === 'string' && value.trim().length > 0) {
      return new Date(value);
    }
    return value;
  },
  z
    .date({
      required_error: 'Release date is required.',
      invalid_type_error: 'Release date must be a valid ISO-8601 date.',
    })
    .refine((date) => !Number.isNaN(date.getTime()), {
      message: 'Release date must be a valid date.',
    })
);

export const additionalInfoSchema = z
  .string()
  .trim()
  .max(5000, 'Additional remarks must be at most 5000 characters.')
  .nullable()
  .optional()
  .transform((val) => {
    if (val === undefined) {
      return undefined;
    }
    if (val === null || val.length === 0) {
      return null;
    }
    return val;
  });

export const checklistStepIdSchema = z
  .string({ required_error: 'Checklist step ID is required.' })
  .trim()
  .refine((id) => VALID_CHECKLIST_STEP_IDS.has(id), {
    message: 'Invalid checklist step ID.',
  });

export const createReleaseSchema = z
  .object({
    name: releaseNameSchema,
    releaseDate: releaseDateSchema,
    additionalInfo: additionalInfoSchema,
  })
  .strict();

export const updateReleaseSchema = z
  .object({
    name: releaseNameSchema.optional(),
    releaseDate: releaseDateSchema.optional(),
    additionalInfo: additionalInfoSchema,
  })
  .strict()
  .refine(
    (data) =>
      data.name !== undefined ||
      data.releaseDate !== undefined ||
      data.additionalInfo !== undefined,
    {
      message:
        'At least one field (name, releaseDate, or additionalInfo) must be provided.',
    }
  );

export const toggleReleaseStepSchema = z
  .object({
    releaseId: uuidSchema,
    stepId: checklistStepIdSchema,
    completed: z.boolean({
      required_error: 'Completed flag must be a boolean.',
      invalid_type_error: 'Completed flag must be a boolean.',
    }),
  })
  .strict();

export const paginationSchema = z.object({
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
});

export function validateWithZod<T>(
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  input: unknown
): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const message = firstIssue?.message ?? 'Invalid input provided.';
    throw badUserInput(
      message,
      result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }))
    );
  }
  return result.data;
}

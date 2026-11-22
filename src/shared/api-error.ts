import { z } from 'zod';

/** The one error shape every API response uses (design spec, section 8). */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string().min(1),
    message: z.string(),
  }),
});

export type ApiErrorBody = z.infer<typeof apiErrorSchema>;

export function apiError(code: string, message: string): ApiErrorBody {
  return { error: { code, message } };
}

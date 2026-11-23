import type { z } from 'zod';
import { apiErrorSchema } from '../../shared/api-error.ts';

/** A failed API call: `code` is the API's error code, or "network" when the server was unreachable. */
export class ApiRequestError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status: number, message: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.status = status;
  }
}

interface RequestOptions<T extends z.ZodType | undefined> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Response schema; omit for empty (204) responses. */
  schema?: T;
  /** Aborting counts as "the server could not be reached". */
  signal?: AbortSignal;
}

export async function apiRequest<T extends z.ZodType | undefined = undefined>(
  path: string,
  { method = 'GET', body, schema, signal }: RequestOptions<T> = {},
): Promise<T extends z.ZodType ? z.infer<T> : undefined> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      cache: 'no-store',
      ...(signal ? { signal } : {}),
      ...(body === undefined
        ? {}
        : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
    });
  } catch {
    throw new ApiRequestError('network', 0, 'The server could not be reached.');
  }

  if (!res.ok) {
    const parsed = apiErrorSchema.safeParse(await res.json().catch(() => null));
    throw parsed.success
      ? new ApiRequestError(parsed.data.error.code, res.status, parsed.data.error.message)
      : new ApiRequestError('unknown', res.status, `Request failed with ${res.status}.`);
  }

  if (!schema) return undefined as T extends z.ZodType ? z.infer<T> : undefined;
  return schema.parse(await res.json()) as T extends z.ZodType ? z.infer<T> : undefined;
}

/** The error code of anything thrown by a request, for picking a message. */
export function errorCode(error: unknown): string {
  return error instanceof ApiRequestError ? error.code : 'unknown';
}

const MESSAGE_CODES = [
  'name_taken',
  'exercise_in_use',
  'not_found',
  'invalid_input',
  'network',
  'workout_empty',
  'workout_in_progress',
] as const;
type MessageCode = (typeof MESSAGE_CODES)[number] | 'unknown';

/** The i18n key of the message to show for a failed request. */
export function errorMessageKey(error: unknown): `errors.${MessageCode}` {
  const code = errorCode(error);
  const known = (MESSAGE_CODES as readonly string[]).includes(code);
  return `errors.${known ? (code as MessageCode) : 'unknown'}`;
}

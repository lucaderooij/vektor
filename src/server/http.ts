import type { Context } from 'hono';
import { z } from 'zod';
import { ApiProblem } from './problem.ts';

/** Variables every API handler can read. In v1 every request is the owner (no login yet). */
export interface ApiEnv {
  Variables: { userId: string };
}

function invalid(message: string) {
  return new ApiProblem(400, 'invalid_input', message);
}

/** The JSON body parsed with a shared schema, or a 400 invalid_input problem. */
export async function readJson<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    throw invalid('The request body is not valid JSON.');
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw invalid(z.prettifyError(parsed.error));
  return parsed.data;
}

const idSchema = z.uuid();

/** A path parameter that must be a UUID, or a 400 invalid_input problem. */
export function readId(c: Context, name = 'id'): string {
  const parsed = idSchema.safeParse(c.req.param(name));
  if (!parsed.success) throw invalid(`The ${name} is not a valid id.`);
  return parsed.data;
}

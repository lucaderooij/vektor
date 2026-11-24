import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** An expected failure with a stable code; routes turn it into the shared error shape. */
export class ApiProblem extends Error {
  readonly status: ContentfulStatusCode;
  readonly code: string;
  /** Extra machine-readable facts for the client, e.g. the id of the conflicting workout. */
  readonly details: Record<string, unknown> | undefined;

  constructor(
    status: ContentfulStatusCode,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiProblem';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFound = (what: string) => new ApiProblem(404, 'not_found', `${what} not found.`);

export const idConflict = () => new ApiProblem(409, 'id_conflict', 'This id is already in use.');

/** The Postgres SQLSTATE of a (possibly wrapped) database error, e.g. "23505". */
export function pgErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current instanceof Object; depth++) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

export const UNIQUE_VIOLATION = '23505';
/** Deleting a row that others still refer to: `on delete restrict` since PostgreSQL 18. */
export const RESTRICT_VIOLATION = '23001';

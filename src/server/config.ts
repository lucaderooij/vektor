import { z } from 'zod';

const PORT_MESSAGE = 'PORT must be a whole number from 1 to 65535.';
const DATABASE_URL_MESSAGE = 'DATABASE_URL must be a postgres:// or postgresql:// URL.';

const configSchema = z.object({
  PORT: z.coerce
    .number({ error: PORT_MESSAGE })
    .int(PORT_MESSAGE)
    .min(1, PORT_MESSAGE)
    .max(65535, PORT_MESSAGE)
    .default(3000),
  // Localhost only unless told otherwise; the Docker image sets HOST=0.0.0.0.
  HOST: z.string().min(1).default('127.0.0.1'),
  // Custom messages only, so an invalid URL (which may hold a password) is never echoed.
  DATABASE_URL: z
    .string({ error: 'DATABASE_URL is required.' })
    .regex(/^postgres(ql)?:\/\/\S+$/, DATABASE_URL_MESSAGE),
});

export interface ServerConfig {
  port: number;
  host: string;
  databaseUrl: string;
}

export function loadConfig(env: NodeJS.ProcessEnv): ServerConfig {
  const parsed = configSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `- ${issue.message}`).join('\n');
    throw new Error(`Invalid server configuration:\n${problems}`);
  }
  return {
    port: parsed.data.PORT,
    host: parsed.data.HOST,
    databaseUrl: parsed.data.DATABASE_URL,
  };
}

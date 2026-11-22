import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce
    .number({ error: 'PORT must be a whole number from 1 to 65535.' })
    .int('PORT must be a whole number from 1 to 65535.')
    .min(1, 'PORT must be a whole number from 1 to 65535.')
    .max(65535, 'PORT must be a whole number from 1 to 65535.')
    .default(3000),
  // Localhost only unless told otherwise; the Docker image sets HOST=0.0.0.0.
  HOST: z.string().min(1).default('127.0.0.1'),
});

export interface ServerConfig {
  port: number;
  host: string;
}

export function loadConfig(env: NodeJS.ProcessEnv): ServerConfig {
  const parsed = configSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid server configuration: ${z.prettifyError(parsed.error)}`);
  }
  return { port: parsed.data.PORT, host: parsed.data.HOST };
}

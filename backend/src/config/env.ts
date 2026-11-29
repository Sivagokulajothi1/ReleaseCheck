import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const postgresUrlSchema = z
  .string()
  .trim()
  .min(1, 'Database URL must not be empty')
  .refine(
    (val) => val.startsWith('postgresql://') || val.startsWith('postgres://'),
    'Database URL must start with postgresql:// or postgres://'
  );

const baseEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_URL: z.string().optional(),
  CORS_ORIGIN: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  DIRECT_URL: z.string().optional(),
  RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .default(60_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).default(300),
});

export interface AppEnv {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  corsOrigins: string[];
  databaseUrl: string;
  directUrl?: string;
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
}

export function parseEnv(raw: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = baseEnvSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const data = parsed.data;
  let databaseUrl = data.DATABASE_URL ?? '';

  if (data.NODE_ENV !== 'test') {
    const dbCheck = postgresUrlSchema.safeParse(data.DATABASE_URL ?? '');
    if (!dbCheck.success) {
      throw new Error(
        `Invalid environment configuration: DATABASE_URL is required and must be a valid PostgreSQL connection string (${dbCheck.error.issues[0]?.message}).`
      );
    }
    databaseUrl = dbCheck.data;

    if (data.DIRECT_URL && data.DIRECT_URL.trim().length > 0) {
      const directCheck = postgresUrlSchema.safeParse(data.DIRECT_URL);
      if (!directCheck.success) {
        throw new Error(
          `Invalid environment configuration: DIRECT_URL must be a valid PostgreSQL connection string.`
        );
      }
    }
  }

  const devDefaultOrigins =
    data.NODE_ENV === 'development'
      ? [
          'http://localhost:5173',
          'http://localhost:5174',
          'http://127.0.0.1:5173',
          'http://127.0.0.1:5174',
        ]
      : [];

  const rawOrigins = [data.FRONTEND_URL, data.CORS_ORIGIN]
    .filter((val): val is string => typeof val === 'string' && val.trim().length > 0)
    .join(',');

  const configuredOrigins = rawOrigins
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0 && origin !== '*');

  if (data.NODE_ENV === 'production' && configuredOrigins.length === 0) {
    throw new Error(
      'Invalid environment configuration: FRONTEND_URL or CORS_ORIGIN must specify at least one explicit origin in production.'
    );
  }

  const corsOrigins = Array.from(
    new Set([
      'http://localhost:5173',
      ...configuredOrigins,
      ...devDefaultOrigins,
    ])
  );

  return {
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    corsOrigins,
    databaseUrl,
    directUrl: data.DIRECT_URL?.trim() || undefined,
    rateLimitWindowMs: data.RATE_LIMIT_WINDOW_MS,
    rateLimitMaxRequests: data.RATE_LIMIT_MAX_REQUESTS,
  };
}

export const env: AppEnv = parseEnv();

import { z } from 'zod';

const PublicEnvSchema = z.object({
  VITE_APP_VERSION: z.string().min(1).default('0.1.0'),
  VITE_API_BASE_URL: z.string().url().optional().or(z.literal('')),
});

export type PublicEnv = z.infer<typeof PublicEnvSchema>;

export function getPublicEnv(): PublicEnv {
  const parsed = PublicEnvSchema.safeParse({
    VITE_APP_VERSION: import.meta.env.VITE_APP_VERSION || '0.1.0',
    VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL || '',
  });
  if (!parsed.success) {
    return { VITE_APP_VERSION: '0.1.0', VITE_API_BASE_URL: '' };
  }
  return parsed.data;
}

export type GarminAccess =
  | { kind: 'direct'; apiKey: string }
  | { kind: 'proxy'; url: string; secret: string };

export interface Config {
  port: number;
  publicUrl: string | undefined;
  telegram: {
    botToken: string;
    webhookSecret: string;
    allowedUserId: number;
  };
  garmin: GarminAccess;
}

type Env = Record<string, string | undefined>;

/**
 * Reads and validates the environment, reporting every problem at once.
 */
export function loadConfig(env: Env = process.env): Config {
  const problems: string[] = [];

  const required = (name: string): string => {
    const value = env[name]?.trim();
    if (!value) problems.push(`${name} is not set`);
    return value ?? '';
  };

  const botToken = required('TELEGRAM_BOT_TOKEN');
  const webhookSecret = required('TELEGRAM_WEBHOOK_SECRET');
  const allowedUserId = Number(required('ALLOWED_TELEGRAM_USER_ID'));
  if (env.ALLOWED_TELEGRAM_USER_ID && !Number.isInteger(allowedUserId)) {
    problems.push('ALLOWED_TELEGRAM_USER_ID must be a number');
  }

  let garmin: GarminAccess;
  if (env.GARMIN_PROXY_URL?.trim()) {
    garmin = {
      kind: 'proxy',
      url: env.GARMIN_PROXY_URL.trim().replace(/\/+$/, ''),
      secret: required('GARMIN_PROXY_SECRET'),
    };
  } else {
    garmin = { kind: 'direct', apiKey: env.GARMIN_PERSONAL_API_KEY?.trim() ?? '' };
    if (!garmin.apiKey) {
      problems.push('set GARMIN_PERSONAL_API_KEY, or GARMIN_PROXY_URL with GARMIN_PROXY_SECRET');
    }
  }

  if (problems.length > 0) {
    throw new Error(`Invalid configuration:\n- ${problems.join('\n- ')}`);
  }

  return {
    port: Number(env.PORT) || 3000,
    publicUrl: env.PUBLIC_URL?.trim().replace(/\/+$/, '') || undefined,
    telegram: { botToken, webhookSecret, allowedUserId },
    garmin,
  };
}

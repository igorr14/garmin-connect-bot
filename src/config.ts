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
  if (webhookSecret && !/^[A-Za-z0-9_-]{1,256}$/.test(webhookSecret)) {
    problems.push('TELEGRAM_WEBHOOK_SECRET may contain only letters, digits, hyphens and underscores (1–256 characters)');
  }
  const userId = required('ALLOWED_TELEGRAM_USER_ID');
  const allowedUserId = Number(userId);
  if (userId && (!/^[1-9]\d*$/.test(userId) || !Number.isSafeInteger(allowedUserId))) {
    problems.push('ALLOWED_TELEGRAM_USER_ID must be a positive integer');
  }

  const portValue = env.PORT?.trim();
  const port = portValue ? Number(portValue) : 3000;
  if (portValue && (!/^\d+$/.test(portValue) || !Number.isInteger(port) || port < 1 || port > 65_535)) {
    problems.push('PORT must be an integer between 1 and 65535');
  }

  const httpsUrl = (name: string): string | undefined => {
    const value = env[name]?.trim();
    if (!value) return undefined;
    try {
      const url = new URL(value);
      if (!value.startsWith('https://') || url.username || url.password || value.includes('?') || value.includes('#')) {
        throw new Error('Invalid URL');
      }
      return url.href.replace(/\/+$/, '');
    } catch {
      problems.push(`${name} must be an HTTPS URL without credentials, a query or a fragment`);
      return undefined;
    }
  };

  const publicUrl = httpsUrl('PUBLIC_URL');
  const proxyUrl = httpsUrl('GARMIN_PROXY_URL');
  let garmin: GarminAccess;
  if (env.GARMIN_PROXY_URL?.trim()) {
    garmin = {
      kind: 'proxy',
      url: proxyUrl ?? '',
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
    port,
    publicUrl,
    telegram: { botToken, webhookSecret, allowedUserId },
    garmin,
  };
}

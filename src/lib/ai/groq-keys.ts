/**
 * Collects all configured Groq API keys from environment variables with deduplication.
 * Supports:
 *  - GROQ_API_KEY
 *  - GROQ_API_KEY_2
 *  - GROQ_API_KEY_3
 *  - GROQ_API_KEYS (comma-separated list of keys)
 */
export function getGroqApiKeys(): string[] {
  const raw: string[] = [];

  if (process.env.GROQ_API_KEY) {
    raw.push(process.env.GROQ_API_KEY);
  }
  if (process.env.GROQ_API_KEY_2) {
    raw.push(process.env.GROQ_API_KEY_2);
  }
  if (process.env.GROQ_API_KEY_3) {
    raw.push(process.env.GROQ_API_KEY_3);
  }
  if (process.env.GROQ_API_KEYS) {
    raw.push(...process.env.GROQ_API_KEYS.split(','));
  }

  const seen = new Set<string>();
  const keys: string[] = [];
  for (const item of raw) {
    const clean = item.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    keys.push(clean);
  }
  return keys;
}

export function shouldFailoverStatus(status: number): boolean {
  return status === 401 || status === 403 || status === 429 || status >= 500;
}

export function parseRetryAfterMs(errorText: string): number | null {
  const match = errorText.match(/try again in\s+(\d+(?:\.\d+)?)\s*(ms|s)/i);
  if (!match) return null;
  const val = Number.parseFloat(match[1]);
  if (Number.isNaN(val) || val <= 0) return null;
  return match[2].toLowerCase() === 'ms' ? Math.ceil(val) : Math.ceil(val * 1000);
}

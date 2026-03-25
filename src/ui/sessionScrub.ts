import type { SessionBundle } from './sessionBundle';

const IPV4_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const URL_HOST_RE = /\bhttps?:\/\/([^\s/:?#]+)(?::\d+)?/gi;
const HOSTNAME_RE = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}\b/gi;
const LABEL_KEY_RE = /(label|name|device|host)/i;

function scrubString(value: string): string {
  return value
    .replace(URL_HOST_RE, (_full, host: string) => `https://[redacted-host:${host.length}]`)
    .replace(IPV4_RE, '[redacted-ip]')
    .replace(HOSTNAME_RE, '[redacted-host]');
}

function scrubUnknown(value: unknown, keyHint?: string): unknown {
  if (typeof value === 'string') {
    if (keyHint && LABEL_KEY_RE.test(keyHint)) {
      return '[redacted-label]';
    }
    return scrubString(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => scrubUnknown(item, keyHint));
  }
  if (!value || typeof value !== 'object') return value;

  const out: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    out[key] = scrubUnknown(nested, key);
  }
  return out;
}

export function scrubSessionBundle(bundle: SessionBundle): SessionBundle {
  return scrubUnknown(bundle) as SessionBundle;
}

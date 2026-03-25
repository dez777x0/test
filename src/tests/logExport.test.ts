import { describe, expect, it } from 'vitest';
import type { LogEntry } from '../core/logging/logger';
import { logsToJson, logsToText } from '../ui/logExport';

describe('log export helpers', () => {
  const entries: LogEntry[] = [
    { ts: '2026-03-22T00:00:00.000Z', level: 'info', source: 'ui', message: 'hello' }
  ];

  it('formats text logs', () => {
    expect(logsToText(entries)).toContain('INFO ui: hello');
  });

  it('formats json logs', () => {
    const json = logsToJson(entries);
    expect(JSON.parse(json)[0].source).toBe('ui');
  });
});

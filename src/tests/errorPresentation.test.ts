import { describe, expect, it } from 'vitest';
import { ChipMismatchError } from '../core/errors/errors';
import { toUserMessage } from '../ui/errorPresentation';

describe('error presentation', () => {
  it('maps flasher error codes to friendly messages', () => {
    const msg = toUserMessage(new ChipMismatchError());
    expect(msg).toContain('Firmware chip does not match');
  });

  it('returns generic message for unknown errors', () => {
    expect(toUserMessage(new Error('boom'))).toContain('Unexpected error');
  });
});

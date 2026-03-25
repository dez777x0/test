import { BetaflightConfigInvalidError, RxUartNotFoundError } from '../errors/errors';
import { sendElrsBootloaderInit } from '../bootloader/elrsInit';
import type { Logger } from '../logging/logger';
import type { ITransport } from '../transports/types';
import { readCliUntilPrompt, withPortRecovery, withRetry } from './cliSession';

export interface BetaflightConfig {
  serialrx_provider: string;
  serialrx_inverted: 'ON' | 'OFF';
  serialrx_halfduplex: 'ON' | 'OFF';
}

export function parseBetaflightCliTranscript(transcript: string): BetaflightConfig {
  if (!/serialrx_provider/i.test(transcript)) throw new BetaflightConfigInvalidError('Betaflight CLI transcript missing serialrx_provider');
  const extract = (key: string): string => {
    const line = transcript.split('\n').find((item) => item.trim().startsWith(`${key} = `));
    if (!line) throw new BetaflightConfigInvalidError(`Missing ${key}`);
    return line.split('=')[1].trim();
  };

  return {
    serialrx_provider: extract('serialrx_provider'),
    serialrx_inverted: extract('serialrx_inverted') as 'ON' | 'OFF',
    serialrx_halfduplex: extract('serialrx_halfduplex') as 'ON' | 'OFF'
  };
}

export function detectRxUartFromSerialTable(serialOutput: string): number {
  const lines = serialOutput.split('\n');
  for (const line of lines) {
    const parts = line.trim().split(/\s+/);
    if (parts[0] !== 'serial' || parts.length < 3) continue;
    const uartId = Number(parts[1]);
    const functionMask = Number(parts[2]);
    if (!Number.isNaN(uartId) && !Number.isNaN(functionMask) && (functionMask & 64) === 64) return uartId;
  }
  throw new RxUartNotFoundError();
}

export async function enterBetaflightPassthrough(
  transport: ITransport,
  logger: Logger,
  baud = 420000
): Promise<void> {
  await withRetry(async () => {
    await transport.write('#');
    await readCliUntilPrompt(transport, logger, { maxChunks: 3 });
  }, logger, 'betaflight cli prompt');

  await transport.write('get serialrx_provider\nget serialrx_inverted\nget serialrx_halfduplex\nserial\n');
  const cliDump = await readCliUntilPrompt(transport, logger, { maxChunks: 6 });
  if (!/serialrx_provider/i.test(cliDump)) throw new BetaflightConfigInvalidError('Betaflight banner/config output missing');
  const config = parseBetaflightCliTranscript(cliDump);
  const uart = detectRxUartFromSerialTable(cliDump);
  const mode = config.serialrx_halfduplex === 'ON' ? '' : 'rxtx';

  await withRetry(
    async () => {
      await withPortRecovery(async () => {
        await transport.write(`serialpassthrough ${uart} ${baud} ${mode}`.trim() + '\n');
        await sendElrsBootloaderInit(transport, logger, config.serialrx_provider === 'GHST' ? 'GHST' : 'CRSF');
      }, transport, logger, 'betaflight passthrough->bootloader');
    },
    logger,
    'betaflight serialpassthrough'
  );
}

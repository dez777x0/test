import { BootloaderEntryFailedError } from '../errors/errors';
import type { Logger } from '../logging/logger';
import type { ITransport } from '../transports/types';

export type ResetStrategy = 'no_reset' | 'default_reset' | 'custom_reset';

export async function enterBootloader(transport: ITransport, logger: Logger, strategy: ResetStrategy = 'default_reset'): Promise<void> {
  logger.log({ level: 'info', source: 'bootloader', phase: 'enter bootloader', message: `strategy=${strategy}` });

  if (strategy === 'default_reset') {
    await transport.setDTR(false);
    await transport.setRTS(true);
    await transport.setDTR(true);
    await transport.setRTS(false);
  } else if (strategy === 'custom_reset') {
    await transport.write(new Uint8Array([0x07, 0x07, 0x12, 0x20]));
  }

  await transport.write(new Uint8Array([0xc0, 0x00, 0x08, 0x24, 0xc0]));
  const response = await transport.readLine(['OK', 'SYNC'], 800);
  if (!response) throw new BootloaderEntryFailedError(`No bootloader response with ${strategy}`);
}

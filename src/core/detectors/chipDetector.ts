import type { ChipTarget } from '../firmware/types';
import type { ITransport } from '../transports/types';

const knownMap: Record<string, ChipTarget> = {
  'ESP32-S3': 'ESP32-S3',
  'ESP32-C3': 'ESP32-C3',
  ESP8285: 'ESP8285',
  ESP8266: 'ESP8266',
  ESP32: 'ESP32'
};

export async function detectChip(transport: ITransport): Promise<ChipTarget> {
  await transport.write('chip_id?\n');
  const line = (await transport.readLine(['\n'], 1500)).toUpperCase();
  const orderedKeys = Object.keys(knownMap).sort((a, b) => b.length - a.length);
  const match = orderedKeys.find((name) => line.includes(name));
  return match ? knownMap[match] : 'UNKNOWN';
}

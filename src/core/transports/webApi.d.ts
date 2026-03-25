interface SerialPort {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  setSignals(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

interface Serial {
  requestPort(): Promise<SerialPort>;
}

interface USB {
  requestDevice(options: { filters: unknown[] }): Promise<USBDevice>;
}

interface USBDevice {
  productName?: string;
  open(): Promise<void>;
  close(): Promise<void>;
}

interface Navigator {
  serial?: Serial;
  usb?: USB;
}

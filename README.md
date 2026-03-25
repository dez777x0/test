# Web Firmware Flasher (Web-First MVP)

A production-oriented, web-first firmware flasher inspired by ExpressLRS Configurator UX and ExpressLRS web-flasher transport logic patterns.

## Goals

- **Primary workflow:** local firmware file selection first.
- Honest platform support with explicit wired/OTA/native-bridge capability reporting.
- Reusable, UI-agnostic flash engine with typed errors and unit/integration tests.

## Setup

```bash
npm install
npm run dev
npm run test
npm run build
```

## Architecture

```text
src/
  core/
    transports/      # WebSerial, WebUSB, OTA HTTP, NativeBridge, Mock
    detectors/       # chip detection
    passthrough/     # Betaflight + INAV transcript and passthrough entry
    bootloader/      # bootloader reset + sync logic
    firmware/        # manifest/filename parsing and hash summary
    flash/           # UI-agnostic flash orchestration
    errors/          # typed error classes
    logging/         # structured logger
  workers/           # dedicated worker for firmware parse/hash
  ui/                # Vue mobile-first UI
  tests/             # unit + integration + transcript fixtures
```

## Platform support matrix

| Platform | Local file selection | Wired flash in browser | OTA / Wi‑Fi | Native bridge |
|---|---:|---:|---:|---:|
| Windows + Chromium | ✅ | ✅ (Web Serial/WebUSB feature dependent) | ✅ | Optional |
| Android browser | ✅ | ⚠️ Feature/browser/device dependent | ✅ | Optional |
| Android wrapper | ✅ | ✅ via `NativeBridgeTransport` | ✅ | ✅ |
| iOS browser (Safari/Chrome) | ✅ | ❌ (not claimed/surfaced as available) | ✅ | ❌ |
| iOS wrapper/native shell | ✅ | ✅ via `NativeBridgeTransport` (if host app implements bridge) | ✅ | ✅ |

## What currently works

- Local file-first UX (`Choose firmware file` is primary CTA).
- `.bin` and `.zip + manifest.json` parsing.
- Firmware metadata summary (target/chip/version + segment addresses + hashes).
- Betaflight passthrough parsing and auto command composition.
- INAV passthrough parsing and auto command composition.
- Bootloader entry strategies with explicit strategy logging.
- Chip mismatch block and force-flash override capability in engine API.
- OTA upload flow to default `http://10.0.0.1/update`.
- Dedicated worker parsing path to keep UI responsive.
- Diagnostics bundle export with first-run consent and optional sensitive-data scrub.

## Example firmware manifest format

```json
{
  "target": "my-target",
  "board": "my-board",
  "version": "v1.2.3",
  "chip": "ESP32-S3",
  "segments": [
    { "file": "bootloader.bin", "address": 4096 },
    { "file": "partitions.bin", "address": 32768 },
    { "file": "firmware.bin", "address": 65536 }
  ]
}
```

## Transcript fixtures

- Betaflight example: `src/tests/fixtures/betaflight_cli.txt`
- INAV example: `src/tests/fixtures/inav_cli.txt`

## Honest limitations

- Browser-based direct flashing is constrained by browser/device APIs and permissions.
- iOS plain browser does **not** expose wired serial flashing capabilities here.
- This MVP uses protocol-safe orchestration + transport abstraction; integrating full esptool-js command set and exact ExpressLRS bootloader packet choreography is the next hardening step.
- Manual expert-mode UI controls (UART picker/baud overrides) are defined by architecture but minimally surfaced in this MVP.

## GAP-анализ

Подробный честный разбор расхождений между целевым production-grade требованием и текущим состоянием MVP: `GAP_ANALYSIS.md`.


## Privacy and trace policy

See `RELEASE_PRIVACY.md` for serial-trace capture and diagnostics bundle redaction policy.

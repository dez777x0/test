<template>
  <main class="container">
    <h1>Web Firmware Flasher</h1>
    <p class="sub">Local-file first flashing with honest platform transport support.</p>

    <section class="actions">
      <label class="primary">
        Choose firmware file
        <input type="file" @change="onFileSelect" accept=".bin,.zip,application/zip" />
      </label>
      <button class="secondary" @click="onConnect" :disabled="isConnecting">Connect device</button>
      <button class="secondary" @click="onProbeOta">Probe OTA endpoint</button>
      <button class="secondary" @click="onOta" :disabled="!firmware">Flash via OTA / Wi-Fi</button>
    </section>

    <section class="status" v-if="transportStatus">
      <span class="badge">{{ transportStatus }}</span>
      <span>{{ platformMessage }}</span>
    </section>

    <section class="diag">
      <h2>Platform diagnostics</h2>
      <p>{{ diagnosticsHint }}</p>
      <ul>
        <li v-for="diag in diagnostics" :key="diag.name">
          <b>{{ diag.name }}</b>: {{ diag.message }}
        </li>
      </ul>
      <label><input type="checkbox" v-model="captureSerialTrace" @change="persistTraceCapture" /> Capture serial traces in diagnostics</label>
      <label><input type="checkbox" v-model="scrubSensitiveDiagnostics" @change="persistScrubDiagnostics" /> Scrub sensitive data in diagnostics export</label>
    </section>

    <section class="ota-settings">
      <div><b>OTA status:</b> {{ otaStatus }}</div>
      <div><b>OTA upload:</b> {{ otaProgress }}%</div>
      <label>OTA host / IP
        <input v-model="otaHost" @change="persistOtaHost" placeholder="http://10.0.0.1" />
      </label>
    </section>

    <section class="expert">
      <label><input type="checkbox" v-model="expertMode" /> Expert mode</label>
      <div v-if="expertMode" class="expert-grid">
        <label>ESP baud <input v-model.number="expert.espBaudRate" type="number" min="115200" /></label>
        <label>Write block size <input v-model.number="expert.writeBlockSize" type="number" min="128" /></label>
        <label>Reset strategy
          <select v-model="expert.resetStrategy">
            <option value="default_reset">default_reset</option>
            <option value="no_reset">no_reset</option>
            <option value="custom_reset">custom_reset</option>
          </select>
        </label>
        <label>ESP flash mode <input v-model="expert.espFlashMode" /></label>
        <label>ESP flash freq <input v-model="expert.espFlashFreq" /></label>
        <label>ESP flash size <input v-model="expert.espFlashSize" /></label>
        <label><input type="checkbox" v-model="expert.erase" /> Erase all</label>
        <label><input type="checkbox" v-model="expert.verify" /> Verify</label>
      </div>
      <label class="danger"><input type="checkbox" v-model="forceFlash" /> Force flash (danger)</label>
    </section>

    <section class="summary" v-if="firmware">
      <h2>Firmware Summary</h2>
      <ul>
        <li><b>Source:</b> {{ firmware.sourceName }}</li>
        <li><b>Chip Target:</b> {{ firmware.metadata.chip ?? 'Unknown' }}</li>
        <li><b>Board/Target:</b> {{ firmware.metadata.target ?? firmware.metadata.board ?? 'Unknown' }}</li>
        <li><b>Version:</b> {{ firmware.metadata.version ?? 'Unknown' }}</li>
      </ul>
      <table>
        <thead><tr><th>Segment</th><th>Address</th><th>SHA-256</th><th>MD5</th></tr></thead>
        <tbody>
          <tr v-for="segment in firmware.segments" :key="segment.name">
            <td>{{ segment.name }}</td>
            <td>0x{{ segment.address.toString(16) }}</td>
            <td>{{ segment.sha256.slice(0, 16) }}…</td>
            <td>{{ segment.md5.slice(0, 16) }}…</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="progress" v-if="progress">
      <h2>Progress</h2>
      <div>{{ progress.phase }} - {{ progress.detail }}</div>
      <progress :value="progress.percent" max="100"></progress>
    </section>

    <section class="logs">
      <h2>Logs</h2>
      <div class="log-actions">
        <button @click="copyLogs">Copy logs</button>
        <button @click="downloadLogsTxt">Download .txt</button>
        <button @click="downloadLogsJson">Download .json</button>
        <button @click="downloadDiagnostics">Download diagnostics bundle</button>
      </div>
      <pre>{{ logText }}</pre>
    </section>

    <div v-if="showDangerModal" class="modal">
      <div class="modal-content">
        <h3>Danger confirmation</h3>
        <p>You enabled force flash. Wrong target/chip can brick hardware. Continue?</p>
        <div class="modal-actions">
          <button @click="showDangerModal = false">Cancel</button>
          <button class="danger" @click="confirmDanger">I understand</button>
        </div>
      </div>
    </div>

    <div v-if="showConsentModal" class="modal">
      <div class="modal-content">
        <h3>Diagnostics export consent</h3>
        <p>Diagnostics bundles include logs, firmware metadata, and transport details for support troubleshooting.</p>
        <label><input type="checkbox" v-model="rememberDiagnosticsConsent" /> Do not ask again on this device</label>
        <div class="modal-actions">
          <button @click="cancelDiagnosticsConsent">Cancel</button>
          <button class="secondary" @click="acceptDiagnosticsConsent">Continue export</button>
        </div>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { MemoryLogger } from '../core/logging/logger';
import type { FirmwarePackage } from '../core/firmware/types';
import { FlasherEngine, type FlashProgress } from '../core/flash/flasherEngine';
import { buildTransports, bestAvailableTransport } from '../core/transports/registry';
import { OtaHttpTransport } from '../core/transports/otaHttpTransport';
import { buildTransportDiagnostics, platformHint } from '../core/transports/diagnostics';
import { downloadText, logsToJson, logsToText } from './logExport';
import { buildSessionBundle } from './sessionBundle';
import { toUserMessage } from './errorPresentation';

const logger = new MemoryLogger();
const engine = new FlasherEngine(logger);
const transports = buildTransports(logger);
const selectedTransport = ref(bestAvailableTransport(transports));
const diagnostics = ref(buildTransportDiagnostics(transports));
const diagnosticsHint = ref(platformHint(diagnostics.value));
const firmware = ref<FirmwarePackage | null>(null);
const isConnecting = ref(false);
const progress = ref<FlashProgress | null>(null);
const platformMessage = ref('');
const otaHost = ref(localStorage.getItem('otaHost') ?? 'http://10.0.0.1');
const captureSerialTrace = ref(localStorage.getItem('captureSerialTrace') !== 'false');
const scrubSensitiveDiagnostics = ref(localStorage.getItem('scrubSensitiveDiagnostics') !== 'false');
const otaProgress = ref(0);
const otaStatus = ref('not probed');

const expertMode = ref(false);
const forceFlash = ref(false);
const showDangerModal = ref(false);
const dangerConfirmed = ref(false);
const showConsentModal = ref(false);
const rememberDiagnosticsConsent = ref(true);
const expert = ref({
  writeBlockSize: 1024,
  resetStrategy: 'default_reset' as 'default_reset' | 'no_reset' | 'custom_reset',
  espBaudRate: 460800,
  espFlashMode: 'keep',
  espFlashFreq: 'keep',
  espFlashSize: 'keep',
  verify: true,
  erase: false
});

const transportStatus = computed(() => {
  const cap = selectedTransport.value.capabilities();
  if (!cap.available) return 'OTA / Wi-Fi';
  if (selectedTransport.value.name === 'NativeBridgeTransport') return 'Native bridge';
  if (selectedTransport.value.name === 'WebSerialTransport') return 'Direct UART';
  if (selectedTransport.value.name === 'WebUSBTransport') return 'Direct UART';
  return 'OTA / Wi-Fi';
});

const logText = computed(() => logsToText(logger.entries));


function persistTraceCapture(): void {
  localStorage.setItem('captureSerialTrace', String(captureSerialTrace.value));
}

function persistScrubDiagnostics(): void {
  localStorage.setItem('scrubSensitiveDiagnostics', String(scrubSensitiveDiagnostics.value));
}

function persistOtaHost(): void {
  localStorage.setItem('otaHost', otaHost.value);
}

async function onFileSelect(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const worker = new Worker(new URL('../workers/firmwareWorker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (!data.ok) {
      logger.log({ level: 'error', source: 'ui', message: data.error });
      return;
    }
    firmware.value = data.parsed;
    localStorage.setItem('lastFirmwareName', data.parsed.sourceName);
    logger.log({ level: 'info', source: 'ui', message: `Loaded ${data.parsed.sourceName}` });
    worker.terminate();
  };
  worker.postMessage({ file });
}

function confirmDanger(): void {
  dangerConfirmed.value = true;
  showDangerModal.value = false;
  void runFlash();
}

async function onConnect(): Promise<void> {
  if (forceFlash.value && !dangerConfirmed.value) {
    showDangerModal.value = true;
    return;
  }
  await runFlash();
}

async function runFlash(): Promise<void> {
  if (!firmware.value) {
    logger.log({ level: 'warn', source: 'ui', message: 'Load firmware first.' });
    return;
  }
  isConnecting.value = true;
  try {
    const cap = selectedTransport.value.capabilities();
    platformMessage.value = cap.reason ?? `Platform: ${cap.platform}`;
    await engine.flash(selectedTransport.value, firmware.value, {
      forceFlash: forceFlash.value,
      verify: expert.value.verify,
      erase: expert.value.erase,
      writeBlockSize: expert.value.writeBlockSize,
      resetStrategy: expert.value.resetStrategy,
      espBaudRate: expert.value.espBaudRate,
      espFlashFreq: expert.value.espFlashFreq,
      espFlashMode: expert.value.espFlashMode,
      espFlashSize: expert.value.espFlashSize
    }, (next) => (progress.value = next));
  } catch (error) {
    logger.log({ level: 'error', source: 'ui', message: toUserMessage(error) });
  } finally {
    isConnecting.value = false;
    dangerConfirmed.value = false;
  }
}


async function onProbeOta(): Promise<void> {
  try {
    const ota = new OtaHttpTransport(logger, otaHost.value);
    await ota.probeEndpoint();
    otaStatus.value = 'reachable';
    logger.log({ level: 'info', source: 'ota', message: `OTA endpoint reachable (${otaHost.value})` });
  } catch (error) {
    otaStatus.value = 'unreachable';
    logger.log({ level: 'error', source: 'ota', message: toUserMessage(error) });
  }
}

async function onOta(): Promise<void> {
  if (!firmware.value) return;
  const ota = new OtaHttpTransport(logger, otaHost.value);
  try {
    await ota.connect();
    const merged = new Blob(firmware.value.segments.map((segment) => segment.data.buffer as ArrayBuffer));
    otaProgress.value = 0;
    await ota.uploadFirmware(merged, (next) => (otaProgress.value = next));
    logger.log({ level: 'info', source: 'ota', message: `OTA upload complete (${otaHost.value})` });
  } catch (error) {
    logger.log({ level: 'error', source: 'ota', message: toUserMessage(error) });
  }
}

async function copyLogs(): Promise<void> {
  await navigator.clipboard.writeText(logText.value);
}

function downloadLogsTxt(): void {
  downloadText(`flash-session-${Date.now()}.txt`, logText.value);
}

function downloadLogsJson(): void {
  downloadText(`flash-session-${Date.now()}.json`, logsToJson(logger.entries));
}

function downloadDiagnostics(): void {
  const hasConsent = localStorage.getItem('diagnosticsExportConsentAccepted') === 'true';
  if (!hasConsent) {
    showConsentModal.value = true;
    return;
  }
  downloadDiagnosticsBundle();
}

function cancelDiagnosticsConsent(): void {
  showConsentModal.value = false;
}

function acceptDiagnosticsConsent(): void {
  if (rememberDiagnosticsConsent.value) {
    localStorage.setItem('diagnosticsExportConsentAccepted', 'true');
  }
  showConsentModal.value = false;
  downloadDiagnosticsBundle();
}

function downloadDiagnosticsBundle(): void {
  const bundle = buildSessionBundle(logger.entries, {
    firmware: firmware.value ? { sourceName: firmware.value.sourceName, metadata: firmware.value.metadata } : undefined,
    diagnostics: diagnostics.value,
    selectedTransport: selectedTransport.value.name
  }, {
    scrubSensitive: scrubSensitiveDiagnostics.value
  });
  downloadText(`flash-diagnostics-${Date.now()}.json`, JSON.stringify(bundle, null, 2));
}
</script>

<style scoped>
.container { max-width: 920px; margin: 0 auto; padding: 1rem; font-family: Inter, system-ui, sans-serif; }
.sub { color: #666; }
.actions { display: flex; gap: .75rem; flex-wrap: wrap; margin: 1rem 0; }
.primary, .secondary { border: 1px solid #222; padding: .6rem .9rem; border-radius: 8px; background: #fff; cursor: pointer; }
.primary input { display: none; }
.status { display: flex; gap: .6rem; align-items: center; }
.badge { background: #111; color: #fff; border-radius: 999px; padding: .2rem .6rem; font-size: .8rem; }
.diag, .ota-settings { margin: .75rem 0; border: 1px solid #ddd; border-radius: 8px; padding: .6rem; }
.ota-settings input { width: 100%; }
.expert { margin: .75rem 0; border: 1px solid #ddd; border-radius: 8px; padding: .6rem; }
.expert-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(160px,1fr)); gap: .4rem .8rem; margin-top: .5rem; }
.expert input, .expert select { width: 100%; }
.summary table { width: 100%; border-collapse: collapse; }
.summary th, .summary td { border-bottom: 1px solid #ddd; padding: .35rem; text-align: left; font-size: .9rem; }
.logs pre { background: #0f172a; color: #d4d4d4; min-height: 130px; padding: .5rem; overflow: auto; }
.log-actions { display: flex; gap: .4rem; }
progress { width: 100%; }
.danger { color: #b00020; }
.modal { position: fixed; inset: 0; background: rgba(0,0,0,.5); display: flex; align-items: center; justify-content: center; }
.modal-content { background: white; padding: 1rem; border-radius: 8px; max-width: 420px; }
.modal-actions { display: flex; justify-content: flex-end; gap: .5rem; }
</style>

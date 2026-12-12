// DIAGNOSTIC BUILD ONLY (chuttenh/readest diag-tts-background). Not for upstream.
//
// Logs to the console with a [TTSDIAG] prefix; on Android the WebView console
// reaches logcat, so `adb logcat -d | grep TTSDIAG` pulls the whole record.
// Every 30 s it records how late the timer fired (throttling), whether an
// animation frame ran (rendering), the page's visibility, the keep-alive
// audio context's state and whether its clock advances, and JS heap size.

type KeepAliveProbe = () => { state: string; time: number } | null;

let keepAliveProbe: KeepAliveProbe = () => null;
let started = false;
let lastTick = 0;
let lastAudioTime = -1;
let rafPending = false;
let rafLate = 0;

const stamp = () => new Date().toISOString().slice(11, 23);

export const diag = (msg: string) => {
  console.warn(`[TTSDIAG] ${stamp()} ${msg}`);
};

export const setKeepAliveProbe = (probe: KeepAliveProbe) => {
  keepAliveProbe = probe;
};

const heapMb = () => {
  const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  return mem ? (mem.usedJSHeapSize / 1048576).toFixed(0) : '?';
};

const tick = () => {
  const now = Date.now();
  const lateMs = lastTick ? now - lastTick - 30000 : 0;
  lastTick = now;
  const ka = keepAliveProbe();
  const audioAdvanced = ka
    ? lastAudioTime < 0
      ? 'n/a'
      : (ka.time - lastAudioTime).toFixed(1)
    : '-';
  if (ka) lastAudioTime = ka.time;
  else lastAudioTime = -1;
  diag(
    `tick late=${lateMs}ms vis=${document.visibilityState} focus=${document.hasFocus()} ` +
      `raf=${rafPending ? `MISSED(${++rafLate})` : 'ok'} keepAlive=${ka ? ka.state : 'none'} ` +
      `audioClock+${audioAdvanced}s heap=${heapMb()}MB`,
  );
  if (!rafPending) {
    rafLate = 0;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
    });
  }
};

export const startTTSDiag = () => {
  if (started || typeof window === 'undefined') return;
  started = true;
  diag('diagnostics started');
  for (const type of ['visibilitychange', 'freeze', 'resume']) {
    document.addEventListener(type, () => diag(`event ${type} vis=${document.visibilityState}`));
  }
  for (const type of ['pagehide', 'pageshow']) {
    window.addEventListener(type, () => diag(`event ${type} vis=${document.visibilityState}`));
  }
  setInterval(tick, 30000);
  tick();
};

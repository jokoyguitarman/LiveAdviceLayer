// Silence-based audio splitting for natural sentence boundaries
const SILENCE_THRESHOLD = 0.015;   // RMS level below which we consider "silence"
const SILENCE_DURATION_MS = 600;   // how long silence must last to trigger a split
const MAX_CHUNK_MS = 15000;        // hard cap — force split even during speech
const MIN_CHUNK_MS = 2000;         // don't send tiny fragments
const MONITOR_INTERVAL_MS = 100;   // how often we check audio levels

export class AudioCaptureService {
  constructor() {
    this.mediaRecorder = null;
    this.stream = null;
    this.chunks = [];
    this.onChunkReady = null;
    this.isRecording = false;
    this.audioContext = null;
    this.analyser = null;
    this.monitorTimer = null;
    this.silenceStart = null;
    this.chunkStart = null;
    this.mimeType = null;
  }

  async getAvailableDevices() {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const audioInputs = devices
      .filter((d) => d.kind === 'audioinput')
      .map((d) => ({
        deviceId: d.deviceId,
        label: d.label || `Microphone ${d.deviceId.slice(0, 8)}`,
        type: 'mic',
      }));

    let desktopSources = [];
    if (window.electronAPI) {
      try {
        const sources = await window.electronAPI.getDesktopSources();
        desktopSources = sources.map((s) => ({
          deviceId: s.id,
          label: `System: ${s.name}`,
          type: 'desktop',
        }));
      } catch (e) {
        console.warn('Could not get desktop sources:', e);
      }
    }

    return [...desktopSources, ...audioInputs];
  }

  async startCapture(device, onChunkReady) {
    this.onChunkReady = onChunkReady;
    this.stop();

    try {
      if (device.type === 'desktop') {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: device.deviceId,
            },
          },
          video: {
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: device.deviceId,
              maxWidth: 1,
              maxHeight: 1,
              maxFrameRate: 1,
            },
          },
        });
        this.stream.getVideoTracks().forEach((t) => t.stop());
        const audioStream = new MediaStream(this.stream.getAudioTracks());
        this.stream = audioStream;
      } else {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: { deviceId: { exact: device.deviceId } },
        });
      }

      this._setupAnalyser();
      this._startRecording();
      this.isRecording = true;
    } catch (err) {
      console.error('Audio capture failed:', err);
      throw err;
    }
  }

  _setupAnalyser() {
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = this.audioContext.createMediaStreamSource(this.stream);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 2048;
    source.connect(this.analyser);
  }

  _getRMS() {
    const data = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      sum += data[i] * data[i];
    }
    return Math.sqrt(sum / data.length);
  }

  _startRecording() {
    this.mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm';

    this.mediaRecorder = new MediaRecorder(this.stream, { mimeType: this.mimeType });
    this.chunks = [];
    this.chunkStart = Date.now();
    this.silenceStart = null;

    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        this.chunks.push(e.data);
      }
    };

    this.mediaRecorder.onstop = () => {
      if (this.chunks.length > 0) {
        const blob = new Blob(this.chunks, { type: this.mimeType });
        this.chunks = [];
        this._processChunk(blob);
      }
    };

    // Request data frequently so chunks array stays populated
    this.mediaRecorder.start(500);

    this._startMonitoring();
  }

  _startMonitoring() {
    if (this.monitorTimer) clearInterval(this.monitorTimer);

    this.monitorTimer = setInterval(() => {
      if (!this.mediaRecorder || this.mediaRecorder.state !== 'recording') return;

      const now = Date.now();
      const elapsed = now - this.chunkStart;
      const rms = this._getRMS();
      const isSilent = rms < SILENCE_THRESHOLD;

      // Track how long we've been in silence
      if (isSilent) {
        if (!this.silenceStart) this.silenceStart = now;
      } else {
        this.silenceStart = null;
      }

      const silenceDuration = this.silenceStart ? now - this.silenceStart : 0;

      // Split conditions:
      // 1. Natural pause detected (silence long enough) AND we have enough audio
      // 2. Hard cap reached — force split regardless
      const naturalPause = silenceDuration >= SILENCE_DURATION_MS && elapsed >= MIN_CHUNK_MS;
      const hardCap = elapsed >= MAX_CHUNK_MS;

      if (naturalPause || hardCap) {
        this._splitChunk();
      }
    }, MONITOR_INTERVAL_MS);
  }

  _splitChunk() {
    if (this.monitorTimer) {
      clearInterval(this.monitorTimer);
      this.monitorTimer = null;
    }

    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.stop();
      // Start a fresh recording segment immediately
      setTimeout(() => {
        if (this.isRecording && this.stream) {
          this._startRecording();
        }
      }, 50);
    }
  }

  async _processChunk(blob) {
    if (this.onChunkReady) {
      const arrayBuffer = await blob.arrayBuffer();
      this.onChunkReady(new Uint8Array(arrayBuffer));
    }
  }

  stop() {
    this.isRecording = false;

    if (this.monitorTimer) {
      clearInterval(this.monitorTimer);
      this.monitorTimer = null;
    }

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.mediaRecorder = null;

    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
      this.analyser = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }

    this.chunks = [];
    this.silenceStart = null;
    this.chunkStart = null;
  }
}

export const audioCaptureService = new AudioCaptureService();

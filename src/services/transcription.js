const MAX_TRANSCRIPT_ENTRIES = 50;
const ROLLING_WINDOW_MS = 2 * 60 * 1000;

export class TranscriptionService {
  constructor() {
    this.entries = [];
    this.fullTranscript = '';
  }

  async transcribe(audioData) {
    if (!window.electronAPI) {
      return { text: '', error: 'Electron API not available' };
    }

    const result = await window.electronAPI.transcribeAudio(Array.from(audioData));

    if (result.text && result.text.trim()) {
      const entry = {
        text: result.text.trim(),
        timestamp: Date.now(),
      };
      this.entries.push(entry);

      if (this.entries.length > MAX_TRANSCRIPT_ENTRIES) {
        this.entries = this.entries.slice(-MAX_TRANSCRIPT_ENTRIES);
      }

      this.fullTranscript = this.entries.map((e) => e.text).join(' ');
    }

    return result;
  }

  getRollingTranscript() {
    const cutoff = Date.now() - ROLLING_WINDOW_MS;
    const recent = this.entries.filter((e) => e.timestamp >= cutoff);
    return recent.map((e) => e.text).join(' ');
  }

  getFullTranscript() {
    return this.fullTranscript;
  }

  getEntries() {
    return [...this.entries];
  }

  clear() {
    this.entries = [];
    this.fullTranscript = '';
  }
}

export const transcriptionService = new TranscriptionService();

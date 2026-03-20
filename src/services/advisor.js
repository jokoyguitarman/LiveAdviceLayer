const MIN_TRANSCRIPT_LENGTH = 20;
const DEBOUNCE_MS = 3000;

export class AdvisorService {
  constructor() {
    this.lastRequestTime = 0;
    this.isProcessing = false;
    this.meetingContext = '';
  }

  setMeetingContext(context) {
    this.meetingContext = context;
  }

  async getSuggestions(rollingTranscript) {
    if (!rollingTranscript || rollingTranscript.length < MIN_TRANSCRIPT_LENGTH) {
      return { suggestions: [], skipped: true };
    }

    const now = Date.now();
    if (now - this.lastRequestTime < DEBOUNCE_MS) {
      return { suggestions: [], skipped: true };
    }

    if (this.isProcessing) {
      return { suggestions: [], skipped: true };
    }

    this.isProcessing = true;
    this.lastRequestTime = now;

    try {
      if (!window.electronAPI) {
        return { suggestions: [], error: 'Electron API not available' };
      }

      const result = await window.electronAPI.getAdvice(
        rollingTranscript,
        this.meetingContext
      );

      return result;
    } catch (err) {
      console.error('Advisor error:', err);
      return { suggestions: [], error: err.message };
    } finally {
      this.isProcessing = false;
    }
  }
}

export const advisorService = new AdvisorService();
